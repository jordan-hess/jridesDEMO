import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { isDemoCard, useRiderAccount } from "@/hooks/useRiderAccount";
import { demoService, type Match, type RideStatus } from "@/data";
import type { FareEstimate } from "@/lib/fare";
import type { GeoPoint } from "@/lib/map";

export type RideState =
  | "idle"
  | "selecting"
  | "options"
  | "confirm"
  | "searching"
  | "matched"
  | "arriving"
  | "in-trip"
  | "failed"
  | "completed";

export interface DriverLocationPoint {
  lat: number;
  lng: number;
  heading: number;
}

/** The seeded driver who took the ride, as the rider sees them. */
export interface MatchedDriver {
  name: string;
  initials: string;
  rating: number;
  vehicle: string;
  plate: string;
}

export interface ActiveRideSession {
  id: string;
  rideState: Exclude<RideState, "idle" | "selecting" | "options" | "confirm">;
  pickupLabel: string;
  pickupLocation: GeoPoint;
  dropoff: string;
  destinationLocation: GeoPoint;
  bookedFareEstimate: FareEstimate;
  bookedChargedTotal: number;
  requestMessage: string;
  rideFailureReason: string | null;
  usedFreeRide: boolean;
  driver: MatchedDriver | null;
  /** Where the driver was when they took the ride; the drive to the pickup starts here. */
  driverStart: DriverLocationPoint | null;
  driverLocation: DriverLocationPoint | null;
  requestedAt: string;
}

interface StartRideRequestParams {
  pickupLabel: string;
  pickupLocation: GeoPoint;
  dropoff: string;
  destinationLocation: GeoPoint;
  selectedFareEstimate: FareEstimate;
}

interface ActiveRideContextValue {
  currentRide: ActiveRideSession | null;
  startRideRequest: (params: StartRideRequestParams) => Promise<boolean>;
  cancelRide: () => Promise<boolean>;
  resetRide: () => void;
}

const WAITING_FOR_ACCEPTANCE_MESSAGE = "Drivers are nearby. Please wait while we look for someone to accept.";
const RETRY_REQUEST_MESSAGE = "No drivers accepted your request. Please try again.";
const TRIP_ERROR_MESSAGE = "Something went wrong with this demo trip. Please try again.";
const USER_CANCELLED_MESSAGE = "Trip cancelled by rider.";

/** How the simulated driver moves: a step every 2 seconds, 8 steps a leg. */
const DRIVE_STEP_MS = 2000;
const DRIVE_STEP_COUNT = 8;
const PICKUP_WAIT_MS = 2000;

const ActiveRideContext = createContext<ActiveRideContextValue | undefined>(undefined);

const getStorageKey = (userId: string | null | undefined) =>
  userId ? `jrides.activeRide.${userId}` : "jrides.activeRide.guest";

const canUseStorage = (storage: Storage | undefined) => Boolean(storage?.getItem) && Boolean(storage?.setItem);

const pause = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

const bearing = (from: GeoPoint, to: GeoPoint) =>
  (Math.atan2(to.lng - from.lng, to.lat - from.lat) * 180) / Math.PI;

const toDriverPoint = (point: GeoPoint, heading: number): DriverLocationPoint => ({
  lat: point.lat,
  lng: point.lng,
  heading,
});

const toMatchedDriver = ({ profile, driver, vehicle }: Match): MatchedDriver => {
  const name = profile.display_name ?? "Your driver";
  return {
    name,
    initials: name
      .split(/\s+/)
      .map((part) => part.charAt(0))
      .join("")
      .slice(0, 2)
      .toUpperCase(),
    rating: driver.rating,
    vehicle: `${vehicle.color} ${vehicle.make} ${vehicle.model}`,
    plate: vehicle.plate,
  };
};

const ensureNotificationPermission = async () => {
  if (typeof window === "undefined" || typeof Notification === "undefined") return;
  if (Notification.permission !== "default") return;

  try {
    await Notification.requestPermission();
  } catch {
    // Ignore browsers that block permission prompts in this context.
  }
};

export const ActiveRideProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useAuth();
  const { state: riderAccountState, consumeFreeRideCredit, restoreFreeRideCredit } = useRiderAccount();
  const storageKey = useMemo(() => getStorageKey(user?.id), [user?.id]);
  const [currentRide, setCurrentRide] = useState<ActiveRideSession | null>(null);
  const promptKeyRef = useRef<string | null>(null);
  /** Bumped to stop the trip that is running, when the rider cancels, resets or signs out. */
  const tripRunRef = useRef(0);
  const currentRideRef = useRef<ActiveRideSession | null>(null);
  currentRideRef.current = currentRide;

  const stopTrip = () => {
    tripRunRef.current += 1;
  };

  const notifyTripStatus = (
    rideId: string,
    title: string,
    body: string,
    tone: "success" | "error" | "message" = "message"
  ) => {
    const nextPromptKey = `${rideId}:${title}:${body}`;
    if (promptKeyRef.current === nextPromptKey) return;
    promptKeyRef.current = nextPromptKey;

    if (tone === "success") {
      toast.success(title, { description: body });
    } else if (tone === "error") {
      toast.error(title, { description: body });
    } else {
      toast.message(title, { description: body });
    }

    if (typeof document === "undefined" || typeof Notification === "undefined") return;
    if (!document.hidden || Notification.permission !== "granted") return;

    try {
      new Notification(title, { body, tag: `ride-status-${rideId}` });
    } catch {
      // Browser notifications are a best effort enhancement.
    }
  };

  const applyRideUpdate = (updater: (existing: ActiveRideSession) => ActiveRideSession) => {
    setCurrentRide((existing) => (existing ? updater(existing) : existing));
  };

  const failRideLocally = (rideId: string, reason: string) => {
    if (currentRideRef.current?.id === rideId && currentRideRef.current.usedFreeRide) {
      currentRideRef.current = { ...currentRideRef.current, usedFreeRide: false };
      restoreFreeRideCredit(reason);
    }
    setCurrentRide((existing) => {
      if (!existing) return existing;
      return {
        ...existing,
        rideState: "failed",
        requestMessage: reason,
        rideFailureReason: reason,
        usedFreeRide: false,
        driverLocation: null,
      };
    });
    notifyTripStatus(rideId, "Trip update", reason, "error");
  };

  /**
   * Plays the trip from the given status to the end: find a driver, drive to
   * the pickup, start, drive to the drop-off, complete. Every step is written
   * to the demo data, so Activity and the driver's history stay in step.
   */
  const runTrip = async (ride: ActiveRideSession, fromStatus: RideStatus) => {
    const runId = ++tripRunRef.current;
    const live = () => tripRunRef.current === runId;

    const drive = async (from: GeoPoint, to: GeoPoint) => {
      const heading = bearing(from, to);
      for (let step = 1; step <= DRIVE_STEP_COUNT; step += 1) {
        await pause(DRIVE_STEP_MS);
        if (!live()) return false;
        const progress = step / DRIVE_STEP_COUNT;
        applyRideUpdate((existing) => ({
          ...existing,
          driverLocation: {
            lat: from.lat + (to.lat - from.lat) * progress,
            lng: from.lng + (to.lng - from.lng) * progress,
            heading,
          },
        }));
      }
      return true;
    };

    try {
      let status = fromStatus;
      let driverStart = ride.driverStart;

      if (status === "requested") {
        const match = await demoService.matching.assign(ride.id);
        if (!live()) return;

        if (!match) {
          const declined = await demoService.rides.get(ride.id);
          if (live()) failRideLocally(ride.id, declined?.failure_reason?.trim() || RETRY_REQUEST_MESSAGE);
          return;
        }

        const driver = toMatchedDriver(match);
        driverStart = toDriverPoint(match.location, match.location.heading ?? 0);
        const start = driverStart;
        applyRideUpdate((existing) => ({
          ...existing,
          rideState: "matched",
          requestMessage: `${driver.name} accepted your trip`,
          rideFailureReason: null,
          driver,
          driverStart: start,
          driverLocation: start,
        }));
        notifyTripStatus(ride.id, "Driver found", `${driver.name} accepted your trip.`, "success");
        status = "accepted";
      }

      if (status === "accepted") {
        if (!(await drive(driverStart ?? ride.pickupLocation, ride.pickupLocation))) return;

        applyRideUpdate((existing) => ({
          ...existing,
          rideState: "arriving",
          requestMessage: `${existing.driver?.name ?? "Your driver"} has arrived. Starting your trip...`,
        }));
        await pause(PICKUP_WAIT_MS);
        if (!live()) return;

        await demoService.rides.start(ride.id);
        if (!live()) return;
        applyRideUpdate((existing) => ({
          ...existing,
          rideState: "in-trip",
          requestMessage: `We are heading to ${existing.dropoff}`,
          driverLocation: toDriverPoint(existing.pickupLocation, bearing(existing.pickupLocation, existing.destinationLocation)),
        }));
        notifyTripStatus(ride.id, "Trip in progress", `You are on the way to ${ride.dropoff}.`);
        status = "in_progress";
      }

      if (status === "in_progress") {
        if (!(await drive(ride.pickupLocation, ride.destinationLocation))) return;

        await demoService.rides.complete(ride.id);
        if (!live()) return;
        applyRideUpdate((existing) => ({
          ...existing,
          rideState: "completed",
          requestMessage: "You have arrived at your destination.",
          rideFailureReason: null,
          usedFreeRide: false,
        }));
        notifyTripStatus(ride.id, "Trip completed", "You have arrived at your destination.", "success");
      }
    } catch {
      if (live()) failRideLocally(ride.id, TRIP_ERROR_MESSAGE);
    }
  };

  // Pick a trip back up after a reload, from wherever the demo data says it is.
  useEffect(() => {
    if (typeof window === "undefined" || !canUseStorage(window.localStorage)) return;

    let cancelled = false;
    stopTrip();
    promptKeyRef.current = null;

    const resume = async () => {
      try {
        const raw = window.localStorage.getItem(storageKey);
        const stored = raw ? (JSON.parse(raw) as ActiveRideSession) : null;
        const ride = stored ? await demoService.rides.get(stored.id) : null;
        if (cancelled) return;

        if (!stored || !ride || !["requested", "accepted", "in_progress"].includes(ride.status)) {
          setCurrentRide(null);
          return;
        }

        const session: ActiveRideSession = {
          ...stored,
          rideState: ride.status === "requested" ? "searching" : ride.status === "accepted" ? "matched" : "in-trip",
        };
        setCurrentRide(session);
        void runTrip(session, ride.status);
      } catch {
        if (!cancelled) setCurrentRide(null);
      }
    };

    void resume();

    return () => {
      cancelled = true;
      stopTrip();
    };
    // runTrip only uses refs and state setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);

  useEffect(() => {
    if (typeof window === "undefined" || !canUseStorage(window.localStorage)) return;

    if (currentRide) {
      window.localStorage.setItem(storageKey, JSON.stringify(currentRide));
    } else {
      window.localStorage.removeItem(storageKey);
    }
  }, [currentRide, storageKey]);

  const startRideRequest = async ({
    pickupLabel,
    pickupLocation,
    dropoff,
    destinationLocation,
    selectedFareEstimate,
  }: StartRideRequestParams) => {
    if (!user) {
      toast.error("You must be signed in to request a ride");
      return false;
    }

    const shouldUseFreeRide = riderAccountState.freeRideCredits > 0;
    const bookedChargedTotal = shouldUseFreeRide ? 0 : selectedFareEstimate.breakdown.total;
    const paymentMethod = riderAccountState.preferredPaymentMethod;

    try {
      if (bookedChargedTotal > 0 && isDemoCard(paymentMethod)) {
        const payment = await demoService.payments.charge(paymentMethod, bookedChargedTotal);
        if (payment.status === "failed") {
          toast.error("Payment declined", { description: payment.reason ?? undefined });
          return false;
        }
      }

      const ride = await demoService.rides.request({
        riderId: user.id,
        pickup: { address: pickupLabel, ...pickupLocation },
        dropoff: { address: dropoff, ...destinationLocation },
        vehicleType: selectedFareEstimate.vehicleType,
        quote: selectedFareEstimate,
        fare: bookedChargedTotal,
      });

      const usedFreeRide = shouldUseFreeRide && consumeFreeRideCredit(selectedFareEstimate.breakdown.total, dropoff);

      const session: ActiveRideSession = {
        id: ride.id,
        rideState: "searching",
        pickupLabel,
        pickupLocation,
        dropoff,
        destinationLocation,
        bookedFareEstimate: selectedFareEstimate,
        bookedChargedTotal,
        requestMessage: WAITING_FOR_ACCEPTANCE_MESSAGE,
        rideFailureReason: null,
        usedFreeRide,
        driver: null,
        driverStart: null,
        driverLocation: null,
        requestedAt: ride.requested_at,
      };

      setCurrentRide(session);
      promptKeyRef.current = null;
      void ensureNotificationPermission();
      void runTrip(session, "requested");
      return true;
    } catch {
      toast.error("Failed to request ride. Please try again.");
      return false;
    }
  };

  const cancelRide = async () => {
    const activeRide = currentRide;
    if (!activeRide) return false;

    stopTrip();
    try {
      await demoService.rides.cancel(activeRide.id, "rider", USER_CANCELLED_MESSAGE);
    } catch {
      // The ride may have ended already; the rider still leaves it.
    }

    failRideLocally(activeRide.id, USER_CANCELLED_MESSAGE);
    notifyTripStatus(activeRide.id, "Trip cancelled", USER_CANCELLED_MESSAGE);
    return true;
  };

  const resetRide = () => {
    stopTrip();
    promptKeyRef.current = null;
    setCurrentRide(null);
  };

  const value: ActiveRideContextValue = { currentRide, startRideRequest, cancelRide, resetRide };

  return <ActiveRideContext.Provider value={value}>{children}</ActiveRideContext.Provider>;
};

export const useActiveRide = () => {
  const context = useContext(ActiveRideContext);
  if (!context) {
    throw new Error("useActiveRide must be used within ActiveRideProvider");
  }

  return context;
};
