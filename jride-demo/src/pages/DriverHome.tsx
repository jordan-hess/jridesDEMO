import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Power, Navigation } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useGeolocation } from "@/hooks/useGeolocation";
import MapView from "@/components/rider/MapView";
import BottomSheet from "@/components/rider/BottomSheet";
import IncomingRequest from "@/components/driver/IncomingRequests";
import { demoService, type Ride } from "@/data";
import { formatCurrencyZAR, haversineDistanceKm } from "@/lib/fare";
import { CAPE_TOWN_CENTER, isServiceableCapeTownDestination } from "@/lib/map";

export type DriverStatus = "offline" | "online" | "request" | "navigating-pickup" | "navigating-dropoff";

const DRIVER_MATCH_SPEED_KMH = 45;
const DRIVER_PICKUP_PHASE_MS = 8000;
const DRIVER_DROPOFF_PHASE_MS = 10000;
/** How long after going online, or after a trip, the next sample request arrives. */
const NEXT_REQUEST_DELAY_MS = 4000;
const DECLINED_REASON = "Declined by driver.";

const getDriverEtaMinutes = (distanceKm: number) =>
  Math.max(1, Math.round((distanceKm / DRIVER_MATCH_SPEED_KMH) * 60 + 2));

interface RideCardData {
  id: string;
  pickup_address: string;
  dropoff_address: string;
  fare: number | null;
  pickup_lat: number | null;
  pickup_lng: number | null;
  pickupDistanceKm: number;
  pickupEtaMinutes: number;
}

const isToday = (iso: string | null) => Boolean(iso) && new Date(iso as string).toDateString() === new Date().toDateString();

const DriverHome = () => {
  const { user } = useAuth();
  const [status, setStatus] = useState<DriverStatus>("offline");
  const [activeRide, setActiveRide] = useState<RideCardData | null>(null);
  const [todayEarnings, setTodayEarnings] = useState(0);
  const [todayTrips, setTodayTrips] = useState(0);
  const [onlineHours] = useState(0);
  const [pendingRide, setPendingRide] = useState<RideCardData | null>(null);
  const timersRef = useRef<number[]>([]);
  const pendingRideRef = useRef<RideCardData | null>(null);
  pendingRideRef.current = pendingRide;

  const { position: userPosition } = useGeolocation(true);
  // Outside the Western Cape there are no demo riders, so the demo driver works from Cape Town.
  const driverPosition = useMemo(
    () =>
      userPosition && isServiceableCapeTownDestination(userPosition)
        ? userPosition
        : { ...CAPE_TOWN_CENTER, heading: null, accuracy: 0 },
    [userPosition]
  );

  const clearRideTimers = () => {
    timersRef.current.forEach((timer) => window.clearTimeout(timer));
    timersRef.current = [];
  };

  const later = (ms: number, run: () => void) => {
    timersRef.current.push(window.setTimeout(run, ms));
  };

  const loadTodayStats = useCallback(async () => {
    if (!user) return;
    try {
      const trips = (await demoService.rides.listForDriver(user.id)).filter(
        (ride) => ride.status === "completed" && isToday(ride.completed_at)
      );
      setTodayTrips(trips.length);
      setTodayEarnings(trips.reduce((sum, ride) => sum + Number(ride.fare ?? 0), 0));
    } catch {
      // Keep the last numbers shown.
    }
  }, [user]);

  useEffect(() => {
    void loadTodayStats();
  }, [loadTodayStats]);

  const toRideCard = (ride: Ride): RideCardData => {
    const pickupDistanceKm =
      ride.pickup_lat != null && ride.pickup_lng != null
        ? haversineDistanceKm(driverPosition, { lat: ride.pickup_lat, lng: ride.pickup_lng })
        : 0;
    return {
      id: ride.id,
      pickup_address: ride.pickup_address,
      dropoff_address: ride.dropoff_address,
      fare: ride.fare,
      pickup_lat: ride.pickup_lat,
      pickup_lng: ride.pickup_lng,
      pickupDistanceKm,
      pickupEtaMinutes: getDriverEtaMinutes(pickupDistanceKm),
    };
  };

  /** Sends the demo driver a request from one of the seeded riders after a short wait. */
  const queueNextRequest = () => {
    later(NEXT_REQUEST_DELAY_MS, async () => {
      try {
        const ride = await demoService.rides.simulateRequest(driverPosition);
        setPendingRide(toRideCard(ride));
        setStatus((current) => (current === "online" ? "request" : current));
      } catch {
        queueNextRequest();
      }
    });
  };

  const toggleOnline = async () => {
    if (!user) return;

    if (status === "offline") {
      try {
        await demoService.drivers.setLocation(user.id, {
          lat: driverPosition.lat,
          lng: driverPosition.lng,
          heading: driverPosition.heading,
        });
        setStatus("online");
        queueNextRequest();
      } catch {
        toast.error("We couldn't put you online. Please try again.");
      }
      return;
    }

    if (status === "online" || status === "request") {
      clearRideTimers();
      if (pendingRide) void demoService.rides.cancel(pendingRide.id, "driver", DECLINED_REASON).catch(() => undefined);
      setStatus("offline");
      setPendingRide(null);
      setActiveRide(null);
      await demoService.drivers.goOffline(user.id).catch(() => undefined);
    }
  };

  const handleAcceptRide = async () => {
    if (!pendingRide || !user) return;
    const ride = pendingRide;

    try {
      await demoService.matching.accept(ride.id, user.id);
    } catch {
      toast.error("That ride is no longer available.");
      setPendingRide(null);
      setStatus("online");
      queueNextRequest();
      return;
    }

    setActiveRide(ride);
    setPendingRide(null);
    setStatus("navigating-pickup");
    clearRideTimers();

    later(DRIVER_PICKUP_PHASE_MS, async () => {
      try {
        await demoService.rides.start(ride.id);
        setStatus("navigating-dropoff");
      } catch {
        toast.error("This trip could not start.");
      }
    });

    later(DRIVER_PICKUP_PHASE_MS + DRIVER_DROPOFF_PHASE_MS, async () => {
      try {
        await demoService.rides.complete(ride.id);
      } catch {
        return;
      }
      toast.success("Trip completed", { description: `You earned ${formatCurrencyZAR(ride.fare)}.` });
      setActiveRide(null);
      setStatus("online");
      void loadTodayStats();
      queueNextRequest();
    });
  };

  const handleDeclineRide = useCallback(() => {
    const declined = pendingRideRef.current;
    if (declined) void demoService.rides.cancel(declined.id, "driver", DECLINED_REASON).catch(() => undefined);
    pendingRideRef.current = null;
    setPendingRide(null);
    setStatus((current) => (current === "request" ? "online" : current));
    queueNextRequest();
    // queueNextRequest only reads refs and the driver's position.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [driverPosition]);

  useEffect(() => {
    return () => {
      clearRideTimers();
    };
  }, []);

  const getSheetHeight = () => {
    switch (status) {
      case "offline":
        return 320;
      case "online":
        return 280;
      case "request":
        return 360;
      case "navigating-pickup":
      case "navigating-dropoff":
        return 240;
      default:
        return 280;
    }
  };

  return (
    <div className="relative h-dvh min-h-dvh w-full overflow-hidden bg-secondary">
      <MapView rideState="idle" userPosition={driverPosition} />

      <div className="absolute top-0 left-0 right-0 z-10 p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="h-10 w-10 rounded-full bg-card border border-border flex items-center justify-center shadow-sm">
              <span className="text-sm font-bold tracking-display text-foreground">J</span>
            </div>
            <div className="px-3 py-1.5 rounded-full bg-card border border-border shadow-sm">
              <span className="text-xs font-semibold text-foreground">Driver Mode</span>
            </div>
          </div>

          <div
            className={`px-3 py-1.5 rounded-full text-xs font-semibold shadow-sm ${
              status === "offline"
                ? "bg-muted text-muted-foreground"
                : status === "request"
                ? "bg-warning text-warning-foreground"
                : "bg-success text-success-foreground"
            }`}
          >
            {status === "offline" && "Offline"}
            {status === "online" && "Online"}
            {status === "request" && "New Request"}
            {status === "navigating-pickup" && "En Route"}
            {status === "navigating-dropoff" && "In Trip"}
          </div>
        </div>
      </div>

      <BottomSheet height={getSheetHeight()}>
        <AnimatePresence mode="wait">
          {status === "offline" && (
            <motion.div
              key="offline"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="space-y-5"
            >
              <div className="text-center space-y-1">
                <h2 className="text-lg font-bold text-foreground tracking-display">You're offline</h2>
                <p className="text-sm text-muted-foreground">
                  Go online and a sample rider will send you a request in a few seconds
                </p>
              </div>

              <button
                onClick={toggleOnline}
                className="w-full py-4 rounded-2xl bg-success text-success-foreground font-bold text-base transition-all active:scale-[0.98] flex items-center justify-center gap-2"
              >
                <Power className="w-5 h-5" />
                Go Online
              </button>

              <QuickStats earnings={todayEarnings} trips={todayTrips} hours={onlineHours} />
            </motion.div>
          )}

          {status === "online" && (
            <motion.div
              key="online"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="space-y-5"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-foreground tracking-display">Searching for rides...</h2>
                  <p className="text-sm text-muted-foreground">Stay in busy areas for faster matches</p>
                </div>
                <div className="relative">
                  <div className="h-3 w-3 rounded-full bg-success" />
                  <div className="absolute inset-0 h-3 w-3 rounded-full bg-success pulse-ring" />
                </div>
              </div>

              <button
                onClick={toggleOnline}
                className="w-full py-3 rounded-xl border border-destructive text-destructive font-medium text-sm transition-all hover:bg-destructive/5 active:scale-[0.98]"
              >
                Go Offline
              </button>

              <QuickStats earnings={todayEarnings} trips={todayTrips} hours={onlineHours} />
            </motion.div>
          )}

          {status === "request" && (
            <motion.div
              key="request"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <IncomingRequest onAccept={handleAcceptRide} onDecline={handleDeclineRide} ride={pendingRide} />
            </motion.div>
          )}

          {(status === "navigating-pickup" || status === "navigating-dropoff") && (
            <motion.div
              key="navigating"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="space-y-3"
            >
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-action/10 flex items-center justify-center">
                  <Navigation className="w-5 h-5 text-action" />
                </div>
                <div>
                  <p className="text-sm font-bold text-foreground">
                    {status === "navigating-pickup" ? "Heading to pickup" : "Heading to drop-off"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {status === "navigating-pickup"
                      ? activeRide?.pickup_address ?? "Pickup confirmed"
                      : activeRide?.dropoff_address ?? "Drop-off confirmed"}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-border bg-secondary p-3">
                <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
                  {status === "navigating-pickup" ? "Next Stop" : "Destination"}
                </p>
                <p className="mt-1 text-sm font-medium text-foreground">
                  {status === "navigating-pickup"
                    ? activeRide?.pickup_address ?? "Pickup confirmed"
                    : activeRide?.dropoff_address ?? "Drop-off confirmed"}
                </p>
              </div>

              <div className="h-1 rounded-full bg-muted overflow-hidden">
                <motion.div
                  className="h-full bg-action rounded-full"
                  initial={{ width: "0%" }}
                  animate={{ width: "100%" }}
                  transition={{
                    duration: status === "navigating-pickup" ? DRIVER_PICKUP_PHASE_MS / 1000 : DRIVER_DROPOFF_PHASE_MS / 1000,
                    ease: "linear",
                  }}
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </BottomSheet>
    </div>
  );
};

const QuickStats = ({ earnings, trips, hours }: { earnings: number; trips: number; hours: number }) => (
  <div className="grid grid-cols-3 gap-3">
    <div className="p-3 rounded-xl bg-secondary border border-border text-center">
      <p className="text-lg font-bold text-foreground tabular-nums">{formatCurrencyZAR(earnings)}</p>
      <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wide">Earned</p>
    </div>
    <div className="p-3 rounded-xl bg-secondary border border-border text-center">
      <p className="text-lg font-bold text-foreground tabular-nums">{trips}</p>
      <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wide">Trips</p>
    </div>
    <div className="p-3 rounded-xl bg-secondary border border-border text-center">
      <p className="text-lg font-bold text-foreground tabular-nums">{hours}h</p>
      <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wide">Online</p>
    </div>
  </div>
);

export default DriverHome;
