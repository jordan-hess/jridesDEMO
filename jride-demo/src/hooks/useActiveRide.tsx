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
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useRiderAccount } from "@/hooks/useRiderAccount";
import type { FareEstimate, VehicleType } from "@/lib/fare";
import type { GeoPoint } from "@/lib/map";
import type { AuthUser } from "@/hooks/useAuth";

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

interface DriverLocationPoint {
  lat: number;
  lng: number;
  heading: number;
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
  dummyDriverActive: boolean;
  dummyDriverLocation: DriverLocationPoint | null;
  usesDummyDriver: boolean;
  requestedAt: string;
}

interface StartRideRequestParams {
  pickupLabel: string;
  pickupLocation: GeoPoint;
  dropoff: string;
  destinationLocation: GeoPoint;
  selectedFareEstimate: FareEstimate;
  effectiveNearbyDriverCount: number;
  nearbyDriversLength: number;
}

interface RideHydrationRecord {
  id: string;
  status: string;
  failure_reason: string | null;
  pickup_address: string;
  pickup_lat: number | null;
  pickup_lng: number | null;
  dropoff_address: string;
  dropoff_lat: number | null;
  dropoff_lng: number | null;
  fare: number | null;
  base_fare: number | null;
  distance_cost: number | null;
  time_cost: number | null;
  surge_multiplier: number | null;
  booking_fee: number | null;
  distance_km: number | null;
  duration_minutes: number | null;
  vehicle_type: string | null;
  created_at: string;
}

interface ActiveRideContextValue {
  currentRide: ActiveRideSession | null;
  startRideRequest: (params: StartRideRequestParams) => Promise<boolean>;
  cancelRide: () => Promise<boolean>;
  resetRide: () => void;
}

const REQUEST_MATCH_TIMEOUT_MS = 25000;
const NO_DRIVERS_MESSAGE = "There are no drivers available in your area right now.";
const WAITING_FOR_ACCEPTANCE_MESSAGE =
  "Drivers are nearby. Please wait while we look for someone to accept.";
const RETRY_REQUEST_MESSAGE = "No drivers accepted your request. Please try again.";
const DUMMY_DRIVER_ACCEPTANCE_FAILED_MESSAGE =
  "The demo driver could not accept this ride. Please try again.";
const USER_CANCELLED_MESSAGE = "Trip cancelled by rider.";
const ENABLE_DUMMY_DRIVER = true;
const DUMMY_DRIVER_ID = "11111111-1111-4111-8111-111111111111";
const DUMMY_DRIVER_NAME = "testDummy";
const DUMMY_ACCEPT_DELAY_MS = 2500;
const DUMMY_PICKUP_WAIT_MS = 2000;
const DUMMY_DRIVER_STEP_MS = 2000;
const DUMMY_DRIVER_STEP_COUNT = 8;
const DUMMY_DRIVER_START = { lat: -33.9249, lng: 18.4241, heading: 180 };

const ActiveRideContext = createContext<ActiveRideContextValue | undefined>(undefined);

const getStorageKey = (userId: string | null | undefined) =>
  userId ? `jrides.activeRide.${userId}` : "jrides.activeRide.guest";

const isDemoAuthUser = (currentUser: AuthUser | null) =>
  currentUser?.app_metadata?.provider === "demo" || currentUser?.user_metadata?.is_demo_account === true;

const isLocalOnlyRide = (ride: ActiveRideSession | null) => Boolean(ride?.id.startsWith("demo-ride-"));

const isTerminalRideState = (rideState: ActiveRideSession["rideState"]) =>
  rideState === "completed" || rideState === "failed";

const canUseStorage = (storage: Storage | undefined) =>
  Boolean(storage?.getItem) && Boolean(storage?.setItem);

const isExpiredRequestedRide = (createdAt: string) =>
  Date.now() - new Date(createdAt).getTime() >= REQUEST_MATCH_TIMEOUT_MS;

const toRideState = (status: string | null | undefined): ActiveRideSession["rideState"] => {
  if (status === "accepted") return "matched";
  if (status === "in_progress") return "in-trip";
  if (status === "completed") return "completed";
  if (status === "cancelled" || status === "declined") return "failed";
  return "searching";
};

const buildFareEstimateFromRide = (ride: RideHydrationRecord): FareEstimate => {
  const baseFare = Number(ride.base_fare ?? 0);
  const distanceCost = Number(ride.distance_cost ?? 0);
  const timeCost = Number(ride.time_cost ?? 0);
  const bookingFee = Number(ride.booking_fee ?? 0);
  const surgeMultiplier = Number(ride.surge_multiplier ?? 1);
  const fallbackSubtotal = (baseFare + distanceCost + timeCost) * surgeMultiplier + bookingFee;
  const total = Number(ride.fare ?? fallbackSubtotal);
  const vehicleType = (ride.vehicle_type as VehicleType | null) ?? "economy";

  return {
    distanceKm: Number(ride.distance_km ?? 0),
    durationMinutes: Number(ride.duration_minutes ?? 0),
    vehicleType,
    nearbyDrivers: 0,
    breakdown: {
      baseFare,
      distanceCost,
      timeCost,
      surgeMultiplier,
      bookingFee,
      subtotal: total - bookingFee,
      total,
    },
  };
};

const buildHydratedRideSession = (ride: RideHydrationRecord): ActiveRideSession | null => {
  if (
    ride.pickup_lat == null ||
    ride.pickup_lng == null ||
    ride.dropoff_lat == null ||
    ride.dropoff_lng == null
  ) {
    return null;
  }

  const rideState = toRideState(ride.status);
  const requestMessage =
    rideState === "matched"
      ? "Driver accepted your trip"
      : rideState === "in-trip"
      ? `We are heading to ${ride.dropoff_address}`
      : rideState === "completed"
      ? "You have arrived at your destination."
      : rideState === "failed"
      ? ride.failure_reason?.trim() || RETRY_REQUEST_MESSAGE
      : WAITING_FOR_ACCEPTANCE_MESSAGE;

  return {
    id: ride.id,
    rideState,
    pickupLabel: ride.pickup_address,
    pickupLocation: {
      lat: ride.pickup_lat,
      lng: ride.pickup_lng,
    },
    dropoff: ride.dropoff_address,
    destinationLocation: {
      lat: ride.dropoff_lat,
      lng: ride.dropoff_lng,
    },
    bookedFareEstimate: buildFareEstimateFromRide(ride),
    bookedChargedTotal: Number(ride.fare ?? 0),
    requestMessage,
    rideFailureReason: rideState === "failed" ? ride.failure_reason?.trim() || RETRY_REQUEST_MESSAGE : null,
    usedFreeRide: false,
    dummyDriverActive: false,
    dummyDriverLocation: null,
    usesDummyDriver: false,
    requestedAt: ride.created_at,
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
  const isDemoUser = isDemoAuthUser(user);
  const storageKey = useMemo(() => getStorageKey(user?.id), [user?.id]);
  const [currentRide, setCurrentRide] = useState<ActiveRideSession | null>(null);
  const [storageChecked, setStorageChecked] = useState(false);
  const promptKeyRef = useRef<string | null>(null);
  const acceptTimeoutRef = useRef<number | null>(null);
  const moveIntervalRef = useRef<number | null>(null);
  const phaseTimeoutRef = useRef<number | null>(null);
  const currentRideRef = useRef<ActiveRideSession | null>(null);

  useEffect(() => {
    currentRideRef.current = currentRide;
  }, [currentRide]);

  const clearDummyTimers = () => {
    if (acceptTimeoutRef.current != null) {
      window.clearTimeout(acceptTimeoutRef.current);
      acceptTimeoutRef.current = null;
    }

    if (moveIntervalRef.current != null) {
      window.clearInterval(moveIntervalRef.current);
      moveIntervalRef.current = null;
    }

    if (phaseTimeoutRef.current != null) {
      window.clearTimeout(phaseTimeoutRef.current);
      phaseTimeoutRef.current = null;
    }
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
      new Notification(title, {
        body,
        tag: `ride-status-${rideId}`,
      });
    } catch {
      // Browser notifications are a best effort enhancement.
    }
  };

  const restoreFreeRideIfNeeded = (reason: string) => {
    setCurrentRide((existing) => {
      if (!existing?.usedFreeRide) return existing;
      restoreFreeRideCredit(reason);
      return {
        ...existing,
        usedFreeRide: false,
      };
    });
  };

  const applyRideUpdate = (
    updater: (existing: ActiveRideSession) => ActiveRideSession | null
  ) => {
    setCurrentRide((existing) => (existing ? updater(existing) : existing));
  };

  const failRideLocally = (reason: string, shouldRestoreCredit = true) => {
    if (shouldRestoreCredit) {
      restoreFreeRideIfNeeded(reason);
    }

    applyRideUpdate((existing) => ({
      ...existing,
      rideState: "failed",
      requestMessage: reason,
      rideFailureReason: reason,
      dummyDriverActive: false,
      dummyDriverLocation: null,
    }));

    const ride = currentRideRef.current;
    if (ride) {
      notifyTripStatus(ride.id, "Trip update", reason, "error");
    }
  };

  const expireRequestedRide = async (rideId: string) => {
    if (rideId.startsWith("demo-ride-")) {
      return true;
    }

    const { error } = await supabase
      .from("rides")
      .update({ status: "declined", failure_reason: RETRY_REQUEST_MESSAGE })
      .eq("id", rideId)
      .eq("status", "requested");

    return !error;
  };

  const syncRideFromStatus = (status: string | null | undefined, failureReason?: string | null) => {
    const ride = currentRideRef.current;
    if (!ride) return;

    if (status === "requested") {
      applyRideUpdate((existing) => ({
        ...existing,
        rideState: "searching",
        requestMessage: WAITING_FOR_ACCEPTANCE_MESSAGE,
        rideFailureReason: null,
      }));
      return;
    }

    if (status === "accepted") {
      applyRideUpdate((existing) => ({
        ...existing,
        rideState: "matched",
        requestMessage: "Driver accepted your trip",
        rideFailureReason: null,
      }));
      notifyTripStatus(ride.id, "Driver found", "A driver accepted your trip.", "success");
      return;
    }

    if (status === "in_progress") {
      applyRideUpdate((existing) => ({
        ...existing,
        rideState: "in-trip",
        requestMessage: `We are heading to ${existing.dropoff}`,
        rideFailureReason: null,
      }));
      notifyTripStatus(ride.id, "Trip in progress", `You are on the way to ${ride.dropoff}.`, "message");
      return;
    }

    if (status === "completed") {
      applyRideUpdate((existing) => ({
        ...existing,
        rideState: "completed",
        requestMessage: "You have arrived at your destination.",
        rideFailureReason: null,
        usedFreeRide: false,
        dummyDriverActive: false,
        dummyDriverLocation: null,
      }));
      notifyTripStatus(ride.id, "Trip completed", "You have arrived at your destination.", "success");
      return;
    }

    if (status === "cancelled" || status === "declined") {
      const resolvedReason = failureReason?.trim() || RETRY_REQUEST_MESSAGE;
      failRideLocally(resolvedReason, true);
    }
  };

  const startDummyDriverFlow = (rideId: string) => {
    clearDummyTimers();
    const isLocalRide = rideId.startsWith("demo-ride-");

    acceptTimeoutRef.current = window.setTimeout(async () => {
      if (!isLocalRide) {
        const { error } = await supabase
          .from("rides")
          .update({
            driver_id: DUMMY_DRIVER_ID,
            status: "accepted",
            failure_reason: null,
          })
          .eq("id", rideId)
          .eq("rider_id", user?.id ?? "")
          .eq("status", "requested");

        if (error) {
          failRideLocally(DUMMY_DRIVER_ACCEPTANCE_FAILED_MESSAGE, true);
          return;
        }
      }

      applyRideUpdate((existing) => ({
        ...existing,
        rideState: "matched",
        requestMessage: `${DUMMY_DRIVER_NAME} accepted your trip`,
        rideFailureReason: null,
        dummyDriverActive: true,
        dummyDriverLocation: DUMMY_DRIVER_START,
      }));

      notifyTripStatus(rideId, "Driver found", `${DUMMY_DRIVER_NAME} accepted your trip.`, "success");

      let step = 0;
      moveIntervalRef.current = window.setInterval(() => {
        const activeRide = currentRideRef.current;
        if (!activeRide) {
          clearDummyTimers();
          return;
        }

        step += 1;
        const progress = Math.min(step / DUMMY_DRIVER_STEP_COUNT, 1);

        applyRideUpdate((existing) => ({
          ...existing,
          dummyDriverLocation: {
            lat: DUMMY_DRIVER_START.lat + (existing.pickupLocation.lat - DUMMY_DRIVER_START.lat) * progress,
            lng: DUMMY_DRIVER_START.lng + (existing.pickupLocation.lng - DUMMY_DRIVER_START.lng) * progress,
            heading: DUMMY_DRIVER_START.heading,
          },
        }));

        if (progress < 1) return;

        if (moveIntervalRef.current != null) {
          window.clearInterval(moveIntervalRef.current);
          moveIntervalRef.current = null;
        }

        applyRideUpdate((existing) => ({
          ...existing,
          rideState: "arriving",
          requestMessage: `${DUMMY_DRIVER_NAME} has arrived. Starting your trip...`,
          dummyDriverLocation: {
            lat: existing.pickupLocation.lat,
            lng: existing.pickupLocation.lng,
            heading: DUMMY_DRIVER_START.heading,
          },
        }));

        phaseTimeoutRef.current = window.setTimeout(async () => {
          const latestRide = currentRideRef.current;
          if (!latestRide) return;

          if (!isLocalRide) {
            const { error: inTripError } = await supabase
              .from("rides")
              .update({ status: "in_progress", failure_reason: null })
              .eq("id", rideId)
              .eq("rider_id", user?.id ?? "");

            if (inTripError) {
              failRideLocally("The trip could not start properly. Please try again.", true);
              return;
            }
          }

          applyRideUpdate((existing) => ({
            ...existing,
            rideState: "in-trip",
            requestMessage: `We are heading to ${existing.dropoff}`,
            rideFailureReason: null,
          }));

          let destinationStep = 0;
          moveIntervalRef.current = window.setInterval(() => {
            const inProgressRide = currentRideRef.current;
            if (!inProgressRide) {
              clearDummyTimers();
              return;
            }

            destinationStep += 1;
            const progressToDestination = Math.min(destinationStep / DUMMY_DRIVER_STEP_COUNT, 1);

            applyRideUpdate((existing) => ({
              ...existing,
              dummyDriverLocation: {
                lat:
                  existing.pickupLocation.lat +
                  (existing.destinationLocation.lat - existing.pickupLocation.lat) * progressToDestination,
                lng:
                  existing.pickupLocation.lng +
                  (existing.destinationLocation.lng - existing.pickupLocation.lng) * progressToDestination,
                heading: DUMMY_DRIVER_START.heading,
              },
            }));

            if (progressToDestination < 1) return;

            if (moveIntervalRef.current != null) {
              window.clearInterval(moveIntervalRef.current);
              moveIntervalRef.current = null;
            }

            if (!isLocalRide) {
              void supabase
                .from("rides")
                .update({
                  status: "completed",
                  completed_at: new Date().toISOString(),
                  failure_reason: null,
                })
                .eq("id", rideId)
                .eq("rider_id", user?.id ?? "");
            }

            applyRideUpdate((existing) => ({
              ...existing,
              rideState: "completed",
              requestMessage: "You have arrived at your destination.",
              rideFailureReason: null,
              usedFreeRide: false,
              dummyDriverActive: false,
            }));

            notifyTripStatus(rideId, "Trip completed", "You have arrived at your destination.", "success");
          }, DUMMY_DRIVER_STEP_MS);
        }, DUMMY_PICKUP_WAIT_MS);
      }, DUMMY_DRIVER_STEP_MS);
    }, DUMMY_ACCEPT_DELAY_MS);
  };

  const resumeDummyFlow = (status: string | null | undefined) => {
    if (!currentRideRef.current?.usesDummyDriver || isTerminalRideState(currentRideRef.current.rideState)) return;

    if (status === "requested") {
      startDummyDriverFlow(currentRideRef.current.id);
      return;
    }

    if (status === "accepted") {
      applyRideUpdate((existing) => ({
        ...existing,
        dummyDriverActive: true,
        dummyDriverLocation: DUMMY_DRIVER_START,
      }));
      return;
    }

    if (status === "in_progress") {
      applyRideUpdate((existing) => ({
        ...existing,
        rideState: "in-trip",
        requestMessage: `We are heading to ${existing.dropoff}`,
        dummyDriverActive: true,
        dummyDriverLocation: {
          lat: existing.pickupLocation.lat,
          lng: existing.pickupLocation.lng,
          heading: DUMMY_DRIVER_START.heading,
        },
      }));
    }
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!canUseStorage(window.localStorage)) {
      setCurrentRide(null);
      setStorageChecked(true);
      return;
    }

    let cancelled = false;

    const loadStoredRide = async () => {
      setStorageChecked(false);

      try {
        const rawValue = window.localStorage.getItem(storageKey);
        const storedRide = rawValue ? (JSON.parse(rawValue) as ActiveRideSession) : null;

        if (!storedRide || isTerminalRideState(storedRide.rideState)) {
          if (!cancelled) {
            setCurrentRide(null);
            promptKeyRef.current = null;
            setStorageChecked(true);
          }
          return;
        }

        if (isLocalOnlyRide(storedRide)) {
          if (!cancelled) {
            setCurrentRide(storedRide);
            promptKeyRef.current = null;
            setStorageChecked(true);
          }
          return;
        }

        const { data } = await supabase
          .from("rides")
          .select("status, failure_reason, created_at")
          .eq("id", storedRide.id)
          .maybeSingle();

        if (!data) {
          if (!cancelled) {
            setCurrentRide(null);
            promptKeyRef.current = null;
            setStorageChecked(true);
          }
          return;
        }

        if (data.status === "requested") {
          if (data.created_at && isExpiredRequestedRide(data.created_at)) {
            await expireRequestedRide(storedRide.id);
            if (!cancelled) {
              setCurrentRide(null);
              promptKeyRef.current = null;
              setStorageChecked(true);
            }
            return;
          }

          if (!cancelled) {
            setCurrentRide({
              ...storedRide,
              rideState: "searching",
              requestMessage: WAITING_FOR_ACCEPTANCE_MESSAGE,
              rideFailureReason: null,
              requestedAt: data.created_at ?? storedRide.requestedAt,
            });
            promptKeyRef.current = null;
            setStorageChecked(true);
          }
          return;
        }

        if (data.status === "accepted" || data.status === "in_progress") {
          if (!cancelled) {
            setCurrentRide({
              ...storedRide,
              rideState: data.status === "accepted" ? "matched" : "in-trip",
              requestMessage:
                data.status === "accepted"
                  ? "Driver accepted your trip"
                  : `We are heading to ${storedRide.dropoff}`,
              rideFailureReason: null,
            });
            promptKeyRef.current = null;
            setStorageChecked(true);
          }
          return;
        }

        if (!cancelled) {
          setCurrentRide(null);
          promptKeyRef.current = null;
          setStorageChecked(true);
        }
      } catch {
        if (!cancelled) {
          setCurrentRide(null);
          setStorageChecked(true);
        }
      }
    };

    void loadStoredRide();

    return () => {
      cancelled = true;
    };
  }, [storageKey]);

  useEffect(() => {
    if (isDemoUser) return;
    if (!storageChecked || !user?.id || currentRide) return;

    const hydrateRideFromDatabase = async () => {
      const { data } = await supabase
        .from("rides")
        .select(
          "id, status, failure_reason, pickup_address, pickup_lat, pickup_lng, dropoff_address, dropoff_lat, dropoff_lng, fare, base_fare, distance_cost, time_cost, surge_multiplier, booking_fee, distance_km, duration_minutes, vehicle_type, created_at"
        )
        .eq("rider_id", user.id)
        .in("status", ["accepted", "in_progress"])
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      const rideRecord = data as RideHydrationRecord | null;
      const hydratedRide = rideRecord ? buildHydratedRideSession(rideRecord) : null;
      if (hydratedRide) {
        setCurrentRide(hydratedRide);
      }
    };

    void hydrateRideFromDatabase();
  }, [currentRide, isDemoUser, storageChecked, user?.id]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!canUseStorage(window.localStorage)) return;

    if (currentRide) {
      window.localStorage.setItem(storageKey, JSON.stringify(currentRide));
    } else {
      window.localStorage.removeItem(storageKey);
    }
  }, [currentRide, storageKey]);

  useEffect(() => {
    return () => {
      clearDummyTimers();
    };
  }, []);

  useEffect(() => {
    if (!currentRide) return;

    if (isLocalOnlyRide(currentRide)) {
      if (currentRide.usesDummyDriver) {
        const resumeStatus =
          currentRide.rideState === "searching"
            ? "requested"
            : currentRide.rideState === "matched" || currentRide.rideState === "arriving"
            ? "accepted"
            : currentRide.rideState === "in-trip"
            ? "in_progress"
            : currentRide.rideState === "completed"
            ? "completed"
            : "declined";
        resumeDummyFlow(resumeStatus);
      }
      return;
    }

    const fetchRideStatus = async () => {
      const { data } = await supabase
        .from("rides")
        .select("status, failure_reason, created_at")
        .eq("id", currentRide.id)
        .maybeSingle();

      if (data?.status === "requested" && data.created_at && isExpiredRequestedRide(data.created_at)) {
        const expired = await expireRequestedRide(currentRide.id);
        if (expired) {
          failRideLocally(RETRY_REQUEST_MESSAGE, true);
          return;
        }
      }

      const status = data?.status;
      syncRideFromStatus(status, data?.failure_reason ?? null);

      if (currentRide.usesDummyDriver) {
        resumeDummyFlow(status);
      }
    };

    void fetchRideStatus();

    const channel = supabase
      .channel(`active-ride-${currentRide.id}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "rides",
          filter: `id=eq.${currentRide.id}`,
        },
        (payload) => {
          const status = String(payload.new.status ?? "");
          const failureReason =
            typeof payload.new.failure_reason === "string" ? payload.new.failure_reason : null;
          syncRideFromStatus(status, failureReason);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [currentRide?.id]);

  useEffect(() => {
    if (!currentRide) return;
    if (currentRide.rideState !== "searching") return;
    if (isLocalOnlyRide(currentRide)) return;

    const remainingMs =
      REQUEST_MATCH_TIMEOUT_MS - (Date.now() - new Date(currentRide.requestedAt).getTime());

    const timeout = window.setTimeout(async () => {
      const activeRide = currentRideRef.current;
      if (!activeRide) return;

      const { data } = await supabase
        .from("rides")
        .select("status")
        .eq("id", activeRide.id)
        .maybeSingle();

      if (data?.status !== "requested") return;

      const { error } = await supabase
        .from("rides")
        .update({ status: "declined", failure_reason: RETRY_REQUEST_MESSAGE })
        .eq("id", activeRide.id)
        .eq("status", "requested");

      if (!error) {
        failRideLocally(RETRY_REQUEST_MESSAGE, true);
      }
    }, Math.max(0, remainingMs));

    return () => {
      window.clearTimeout(timeout);
    };
  }, [currentRide?.id, currentRide?.requestedAt, currentRide?.rideState]);

  const startRideRequest = async ({
    pickupLabel,
    pickupLocation,
    dropoff,
    destinationLocation,
    selectedFareEstimate,
    effectiveNearbyDriverCount,
    nearbyDriversLength,
  }: StartRideRequestParams) => {
    if (!user) {
      toast.error("You must be signed in to request a ride");
      return false;
    }

    if (!isDemoUser && effectiveNearbyDriverCount === 0) {
      toast.error(NO_DRIVERS_MESSAGE);
      return false;
    }

    const shouldUseFreeRide = riderAccountState.freeRideCredits > 0;
    const bookedChargedTotal = shouldUseFreeRide ? 0 : selectedFareEstimate.breakdown.total;

    let rideId = `demo-ride-${Date.now()}`;

    if (!isDemoUser) {
      const { data, error } = await supabase
        .from("rides")
        .insert({
          rider_id: user.id,
          pickup_address: pickupLabel,
          dropoff_address: dropoff,
          pickup_lat: pickupLocation.lat,
          pickup_lng: pickupLocation.lng,
          dropoff_lat: destinationLocation.lat,
          dropoff_lng: destinationLocation.lng,
          fare: bookedChargedTotal,
          base_fare: selectedFareEstimate.breakdown.baseFare,
          booking_fee: selectedFareEstimate.breakdown.bookingFee,
          distance_cost: selectedFareEstimate.breakdown.distanceCost,
          time_cost: selectedFareEstimate.breakdown.timeCost,
          surge_multiplier: selectedFareEstimate.breakdown.surgeMultiplier,
          distance_km: selectedFareEstimate.distanceKm,
          duration_minutes: selectedFareEstimate.durationMinutes,
          vehicle_type: selectedFareEstimate.vehicleType,
          failure_reason: null,
          status: "requested",
        })
        .select("id")
        .single();

      if (error || !data) {
        toast.error(error?.message || "Failed to request ride");
        return false;
      }

      rideId = data.id;
    }

    const usedFreeRide =
      shouldUseFreeRide && consumeFreeRideCredit(selectedFareEstimate.breakdown.total, dropoff);

    const nextRide: ActiveRideSession = {
      id: rideId,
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
      dummyDriverActive: false,
      dummyDriverLocation: null,
      usesDummyDriver: isDemoUser || (ENABLE_DUMMY_DRIVER && nearbyDriversLength === 0),
      requestedAt: new Date().toISOString(),
    };

    setCurrentRide(nextRide);
    promptKeyRef.current = null;
    void ensureNotificationPermission();

    if (nextRide.usesDummyDriver) {
      startDummyDriverFlow(nextRide.id);
    }

    return true;
  };

  const cancelRide = async () => {
    const activeRide = currentRideRef.current;
    if (!activeRide) return false;

    if (isLocalOnlyRide(activeRide)) {
      clearDummyTimers();
      failRideLocally(USER_CANCELLED_MESSAGE, true);
      notifyTripStatus(activeRide.id, "Trip cancelled", USER_CANCELLED_MESSAGE, "message");
      return true;
    }

    const { error } = await supabase
      .from("rides")
      .update({ status: "cancelled", failure_reason: USER_CANCELLED_MESSAGE })
      .eq("id", activeRide.id);

    if (error) {
      toast.error("We couldn't cancel the ride right now.");
      return false;
    }

    clearDummyTimers();
    failRideLocally(USER_CANCELLED_MESSAGE, true);
    notifyTripStatus(activeRide.id, "Trip cancelled", USER_CANCELLED_MESSAGE, "message");
    return true;
  };

  const resetRide = () => {
    clearDummyTimers();
    promptKeyRef.current = null;
    setCurrentRide(null);
  };

  const value = useMemo<ActiveRideContextValue>(
    () => ({
      currentRide,
      startRideRequest,
      cancelRide,
      resetRide,
    }),
    [cancelRide, currentRide, resetRide, startRideRequest]
  );

  return <ActiveRideContext.Provider value={value}>{children}</ActiveRideContext.Provider>;
};

export const useActiveRide = () => {
  const context = useContext(ActiveRideContext);
  if (!context) {
    throw new Error("useActiveRide must be used within ActiveRideProvider");
  }

  return context;
};
