import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Power, Navigation } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useDriverLocationUpdater } from "@/hooks/useDriverLocationUpdater";
import { useGeolocation } from "@/hooks/useGeolocation";
import MapView from "@/components/rider/MapView";
import BottomSheet from "@/components/rider/BottomSheet";
import IncomingRequest from "@/components/driver/IncomingRequests";
import { formatCurrencyZAR, haversineDistanceKm } from "@/lib/fare";

export type DriverStatus = "offline" | "online" | "request" | "navigating-pickup" | "navigating-dropoff";

const DRIVER_MATCH_RADIUS_KM = 30;
const DRIVER_MATCH_MAX_ETA_MIN = 15;
const DRIVER_MATCH_SPEED_KMH = 45;
const DRIVER_PICKUP_PHASE_MS = 8000;
const DRIVER_DROPOFF_PHASE_MS = 10000;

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

const DriverHome = () => {
  const { user } = useAuth();
  const [status, setStatus] = useState<DriverStatus>("offline");
  const [activeRideId, setActiveRideId] = useState<string | null>(null);
  const [activeRide, setActiveRide] = useState<RideCardData | null>(null);
  const [todayEarnings, setTodayEarnings] = useState(0);
  const [todayTrips, setTodayTrips] = useState(0);
  const [onlineHours, setOnlineHours] = useState(0);
  const [declinedRideIds, setDeclinedRideIds] = useState<string[]>([]);
  const [pendingRide, setPendingRide] = useState<RideCardData | null>(null);
  const pickupPhaseTimeoutRef = useRef<number | null>(null);
  const dropoffPhaseTimeoutRef = useRef<number | null>(null);

  const { position: userPosition, error: geolocationError } = useGeolocation(true);
  const shouldShareLocation = status !== "offline";
  useDriverLocationUpdater(user?.id ?? null, activeRideId, shouldShareLocation, userPosition);

  const clearRideTimers = () => {
    if (pickupPhaseTimeoutRef.current != null) {
      window.clearTimeout(pickupPhaseTimeoutRef.current);
      pickupPhaseTimeoutRef.current = null;
    }

    if (dropoffPhaseTimeoutRef.current != null) {
      window.clearTimeout(dropoffPhaseTimeoutRef.current);
      dropoffPhaseTimeoutRef.current = null;
    }
  };

  const resetActiveRide = () => {
    clearRideTimers();
    setActiveRide(null);
    setActiveRideId(null);
  };

  const toggleOnline = async () => {
    if (status === "offline") {
      if (!userPosition) {
        toast.error("Allow location services before going online as a driver.");
        return;
      }
      setStatus("online");
      return;
    }

    if (status === "online" || status === "request") {
      setStatus("offline");
      setPendingRide(null);
      setDeclinedRideIds([]);
      resetActiveRide();

      if (user?.id) {
        await supabase.from("driver_locations").delete().eq("driver_id", user.id);
      }
    }
  };

  useEffect(() => {
    if (status !== "online" || !userPosition) return;

    const fetchPendingRide = async () => {
      const { data } = await supabase
        .from("rides")
        .select("id, pickup_address, dropoff_address, fare, pickup_lat, pickup_lng")
        .eq("status", "requested")
        .is("driver_id", null)
        .order("created_at", { ascending: true });

      const requestedRides = ((data as Omit<RideCardData, "pickupDistanceKm" | "pickupEtaMinutes">[]) ?? [])
        .filter((ride) => !declinedRideIds.includes(ride.id))
        .map((ride) => {
          const hasPickupCoords = ride.pickup_lat != null && ride.pickup_lng != null;
          const pickupDistanceKm = hasPickupCoords
            ? haversineDistanceKm(
                { lat: userPosition.lat, lng: userPosition.lng },
                { lat: ride.pickup_lat as number, lng: ride.pickup_lng as number }
              )
            : Number.POSITIVE_INFINITY;

          return {
            ...ride,
            pickupDistanceKm,
            pickupEtaMinutes: getDriverEtaMinutes(pickupDistanceKm),
          };
        })
        .filter(
          (ride) =>
            ride.pickupDistanceKm <= DRIVER_MATCH_RADIUS_KM ||
            ride.pickupEtaMinutes <= DRIVER_MATCH_MAX_ETA_MIN
        )
        .sort((a, b) => a.pickupDistanceKm - b.pickupDistanceKm);

      if (requestedRides.length > 0) {
        setPendingRide(requestedRides[0]);
        setStatus("request");
      } else {
        setPendingRide(null);
      }
    };

    void fetchPendingRide();
    const interval = window.setInterval(fetchPendingRide, 5000);

    return () => {
      window.clearInterval(interval);
    };
  }, [declinedRideIds, status, userPosition]);

  const handleAcceptRide = async () => {
    if (!pendingRide || !user || !userPosition) return;

    const { error } = await supabase
      .from("rides")
      .update({ driver_id: user.id, status: "accepted", failure_reason: null })
      .is("driver_id", null)
      .eq("status", "requested")
      .eq("id", pendingRide.id);

    if (error) {
      toast.error("That ride is no longer available.");
      setPendingRide(null);
      setStatus("online");
      return;
    }

    await supabase.from("driver_locations").upsert(
      {
        driver_id: user.id,
        lat: userPosition.lat,
        lng: userPosition.lng,
        heading: Math.round(userPosition.heading ?? 0),
        ride_id: pendingRide.id,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "driver_id" }
    );

    setActiveRide(pendingRide);
    setActiveRideId(pendingRide.id);
    setPendingRide(null);
    setStatus("navigating-pickup");
    clearRideTimers();

    pickupPhaseTimeoutRef.current = window.setTimeout(async () => {
      const { error: startError } = await supabase
        .from("rides")
        .update({ status: "in_progress", failure_reason: null })
        .eq("id", pendingRide.id)
        .eq("driver_id", user.id)
        .eq("status", "accepted");

      if (!startError) {
        setStatus("navigating-dropoff");
      }
    }, DRIVER_PICKUP_PHASE_MS);

    dropoffPhaseTimeoutRef.current = window.setTimeout(async () => {
      const { error: completionError } = await supabase
        .from("rides")
        .update({
          status: "completed",
          completed_at: new Date().toISOString(),
          failure_reason: null,
        })
        .eq("id", pendingRide.id)
        .eq("driver_id", user.id)
        .in("status", ["accepted", "in_progress"]);

      if (completionError) return;

      setTodayTrips((t) => t + 1);
      setTodayEarnings((e) => e + Number(pendingRide.fare ?? 18.5));
      setStatus("online");
      resetActiveRide();

      await supabase.from("driver_locations").upsert(
        {
          driver_id: user.id,
          lat: userPosition.lat,
          lng: userPosition.lng,
          heading: Math.round(userPosition.heading ?? 0),
          ride_id: null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "driver_id" }
      );
    }, DRIVER_PICKUP_PHASE_MS + DRIVER_DROPOFF_PHASE_MS);
  };

  const handleDeclineRide = () => {
    if (pendingRide) {
      setDeclinedRideIds((current) =>
        current.includes(pendingRide.id) ? current : [...current, pendingRide.id]
      );
    }
    setPendingRide(null);
    setStatus("online");
  };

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
      <MapView rideState="idle" userPosition={userPosition} />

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
                  {userPosition
                    ? "Go online to start receiving ride requests"
                    : geolocationError || "Allow location services to start receiving ride requests"}
                </p>
              </div>

              <button
                onClick={toggleOnline}
                disabled={!userPosition}
                className="w-full py-4 rounded-2xl bg-success text-success-foreground font-bold text-base transition-all active:scale-[0.98] flex items-center justify-center gap-2"
              >
                <Power className="w-5 h-5" />
                {userPosition ? "Go Online" : "Location Required"}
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
