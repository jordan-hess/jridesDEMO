import {
  calculateFare,
  estimateRoute,
  haversineDistanceKm,
  type Coordinates,
  type FareEstimate,
  type VehicleType,
} from "@/lib/fare";
import { PLACES } from "@/data/seed";
import { OTHER_RIDERS } from "@/data/seed/people";
import { nearestPlace, searchPlaces } from "@/data/places";
import type { DemoStore } from "@/data/store";
import type {
  AppRole,
  DemoDatabase,
  Driver,
  DriverLocation,
  Place,
  Profile,
  Ride,
  Vehicle,
} from "@/data/types";

/** A pickup or drop-off: a seeded place, a saved place, or the rider's current position. */
export type Stop = Pick<Place, "address" | "lat" | "lng">;

export interface RideRequest {
  riderId: string;
  pickup: Stop;
  dropoff: Stop;
  vehicleType: VehicleType;
  /** The quote the rider accepted. Without it the fare is worked out again. */
  quote?: FareEstimate;
  /** What the rider pays, when it differs from the quote (a free ride is 0). */
  fare?: number;
}

export interface DriverDetails {
  profile: Profile;
  driver: Driver;
  vehicle: Vehicle;
}

export interface Match extends DriverDetails {
  ride: Ride;
  location: DriverLocation;
  /** How far the driver was from the pickup when matched. */
  distanceKm: number;
}

export interface DemoCard {
  id: string;
  brand: "Visa" | "Mastercard";
  label: string;
  last4: string;
  /** Lets visitors see both the paid and the declined state. */
  outcome: "approved" | "declined";
}

export interface PaymentResult {
  id: string;
  cardId: string;
  amount: number;
  status: "paid" | "failed";
  reason: string | null;
}

export type ProfileUpdate = Partial<Omit<Profile, "id" | "user_id" | "created_at" | "updated_at">>;

export interface DemoService {
  profiles: {
    get(userId: string): Promise<Profile | null>;
    list(userIds: string[]): Promise<Profile[]>;
    update(userId: string, patch: ProfileUpdate): Promise<Profile>;
  };
  roles: {
    get(userId: string): Promise<AppRole[]>;
  };
  places: {
    search(query: string): Promise<Place[]>;
  };
  rides: {
    get(rideId: string): Promise<Ride | null>;
    listForRider(riderId: string): Promise<Ride[]>;
    listForDriver(driverId: string): Promise<Ride[]>;
    quote(pickup: Coordinates, dropoff: Coordinates): Promise<FareEstimate[]>;
    request(request: RideRequest): Promise<Ride>;
    /** A request from one of the other seeded riders near a point, so the demo driver has someone to pick up. */
    simulateRequest(near: Coordinates): Promise<Ride>;
    start(rideId: string): Promise<Ride>;
    complete(rideId: string): Promise<Ride>;
    cancel(rideId: string, by: AppRole, reason?: string): Promise<Ride>;
    rate(rideId: string, rating: number): Promise<Ride>;
  };
  matching: {
    /** Gives a requested ride to the nearest free driver of its type, or declines it when there is none. */
    assign(rideId: string): Promise<Match | null>;
    /** A driver who is online takes a requested ride. */
    accept(rideId: string, driverId: string): Promise<Ride>;
  };
  drivers: {
    get(driverId: string): Promise<DriverDetails | null>;
    locations(): Promise<DriverLocation[]>;
    nearby(center: Coordinates, radiusKm?: number): Promise<DriverLocation[]>;
    setLocation(driverId: string, position: Coordinates & { heading?: number | null; speed?: number | null }): Promise<DriverLocation>;
    goOffline(driverId: string): Promise<void>;
  };
  payments: {
    cards: DemoCard[];
    charge(cardId: string, amount: number): Promise<PaymentResult>;
  };
  /** Called after every data change, in place of v1's Supabase realtime channels. */
  subscribe(listener: () => void): () => void;
  reset(): void;
}

export class DemoServiceError extends Error {
  constructor(
    message: string,
    readonly code: "not_found" | "invalid" | "invalid_state" | "unavailable"
  ) {
    super(message);
    this.name = "DemoServiceError";
  }
}

type Delay = number | { minMs: number; maxMs: number };

export interface CreateDemoServiceOptions {
  store: DemoStore;
  now?: () => Date;
  /** Delay on every call, so loading states show. Default 150 to 600 ms. */
  latency?: Delay;
  /** Share of calls, 0 to 1, that fail with "unavailable", to show error states. Default 0. */
  failureRate?: number;
  /** Extra wait before a driver is matched. Default 2 to 5 seconds. */
  matchDelayMs?: Delay;
  random?: () => number;
}

const VEHICLE_TYPES: VehicleType[] = ["economy", "comfort", "premium"];
const MATCH_RADIUS_KM = 30;
const NO_DRIVER_REASON = "No drivers are free near you right now. Please try again in a moment.";

export const DEMO_CARDS: DemoCard[] = [
  { id: "demo-visa", brand: "Visa", label: "Demo Visa", last4: "4242", outcome: "approved" },
  { id: "demo-mastercard-declined", brand: "Mastercard", label: "Demo Mastercard (always declined)", last4: "0002", outcome: "declined" },
];

const fallbackId = (() => {
  let counter = 0;
  return () => `${Date.now().toString(36)}-${(counter += 1).toString(36)}`;
})();

const newId = (prefix: string) =>
  `${prefix}-${typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : fallbackId()}`;

const sleep = (ms: number) => (ms > 0 ? new Promise<void>((resolve) => setTimeout(resolve, ms)) : Promise.resolve());

export const createDemoService = ({
  store,
  now = () => new Date(),
  latency = { minMs: 150, maxMs: 600 },
  failureRate = 0,
  matchDelayMs = { minMs: 2000, maxMs: 5000 },
  random = Math.random,
}: CreateDemoServiceOptions): DemoService => {
  const pickDelay = (delay: Delay) =>
    typeof delay === "number" ? delay : delay.minMs + Math.round(random() * (delay.maxMs - delay.minMs));

  /** Every public call goes through here: wait, maybe fail, then run against the store. */
  const call = async <T,>(run: () => T): Promise<T> => {
    await sleep(pickDelay(latency));
    if (failureRate > 0 && random() < failureRate) {
      throw new DemoServiceError("The demo service did not respond. Please try again.", "unavailable");
    }
    return run();
  };

  const db = () => store.getState();
  const stamp = () => now().toISOString();

  const findRide = (rideId: string) => {
    const ride = db().rides.find((r) => r.id === rideId);
    if (!ride) throw new DemoServiceError(`Ride ${rideId} was not found.`, "not_found");
    return ride;
  };

  const patchRide = (rideId: string, patch: Partial<Ride>, extra?: (next: DemoDatabase) => DemoDatabase) => {
    const updatedAt = stamp();
    const next = store.update((current) => {
      const updated = {
        ...current,
        rides: current.rides.map((r) => (r.id === rideId ? { ...r, ...patch, updated_at: updatedAt } : r)),
      };
      return extra ? extra(updated) : updated;
    });
    return next.rides.find((r) => r.id === rideId)!;
  };

  /** Frees the driver on this ride and, if given, moves them to where the ride ended. */
  const releaseDriver = (ride: Ride, moveTo?: Coordinates) => (current: DemoDatabase) => ({
    ...current,
    driverLocations: current.driverLocations.map((location) =>
      location.driver_id === ride.driver_id && location.ride_id === ride.id
        ? { ...location, ride_id: null, ...(moveTo ?? {}), updated_at: stamp(), recorded_at: stamp() }
        : location
    ),
  });

  const driverDetails = (state: DemoDatabase, driverId: string): DriverDetails | null => {
    const driver = state.drivers.find((d) => d.user_id === driverId);
    const profile = state.profiles.find((p) => p.user_id === driverId);
    const vehicle = driver && state.vehicles.find((v) => v.id === driver.vehicle_id);
    return driver && profile && vehicle ? { driver, profile, vehicle } : null;
  };

  const freeDriversNear = (state: DemoDatabase, center: Coordinates, radiusKm = MATCH_RADIUS_KM) =>
    state.driverLocations
      .filter((location) => location.ride_id === null)
      .map((location) => ({ location, distanceKm: haversineDistanceKm(center, location) }))
      .filter(({ distanceKm }) => distanceKm <= radiusKm)
      .sort((a, b) => a.distanceKm - b.distanceKm);

  const insertRide = ({ riderId, pickup, dropoff, vehicleType, quote, fare }: RideRequest): Ride => {
    const route = quote ?? estimateRoute(pickup, dropoff);
    const { breakdown } = quote ?? calculateFare(route, vehicleType, freeDriversNear(db(), pickup).length);
    const createdAt = stamp();
    const ride: Ride = {
      id: newId("ride"),
      rider_id: riderId,
      driver_id: null,
      vehicle_id: null,
      vehicle_type: vehicleType,
      status: "requested",
      pickup_address: pickup.address,
      pickup_lat: pickup.lat,
      pickup_lng: pickup.lng,
      dropoff_address: dropoff.address,
      dropoff_lat: dropoff.lat,
      dropoff_lng: dropoff.lng,
      distance_km: route.distanceKm,
      duration_minutes: route.durationMinutes,
      base_fare: breakdown.baseFare,
      distance_cost: breakdown.distanceCost,
      time_cost: breakdown.timeCost,
      booking_fee: breakdown.bookingFee,
      surge_multiplier: breakdown.surgeMultiplier,
      fare: fare ?? breakdown.total,
      rating: null,
      failure_reason: null,
      promotion_id: null,
      cancelled_by_role: null,
      requested_at: createdAt,
      accepted_at: null,
      started_at: null,
      completed_at: null,
      cancelled_at: null,
      created_at: createdAt,
      updated_at: createdAt,
    };
    store.update((current) => ({ ...current, rides: [ride, ...current.rides] }));
    return ride;
  };

  const byNewest =(rides: Ride[]) => [...rides].sort((a, b) => b.created_at.localeCompare(a.created_at));

  return {
    profiles: {
      get: (userId) => call(() => db().profiles.find((p) => p.user_id === userId) ?? null),
      list: (userIds) => call(() => db().profiles.filter((p) => userIds.includes(p.user_id))),
      update: (userId, patch) =>
        call(() => {
          if (!db().profiles.some((p) => p.user_id === userId)) {
            throw new DemoServiceError(`Profile ${userId} was not found.`, "not_found");
          }
          const updatedAt = stamp();
          const next = store.update((current) => ({
            ...current,
            profiles: current.profiles.map((p) => (p.user_id === userId ? { ...p, ...patch, updated_at: updatedAt } : p)),
          }));
          return next.profiles.find((p) => p.user_id === userId)!;
        }),
    },

    roles: {
      get: (userId) => call(() => db().userRoles.filter((r) => r.user_id === userId).map((r) => r.role)),
    },

    places: {
      search: (query) =>
        call(() => searchPlaces(query)),
    },

    rides: {
      get: (rideId) => call(() => db().rides.find((r) => r.id === rideId) ?? null),
      listForRider: (riderId) => call(() => byNewest(db().rides.filter((r) => r.rider_id === riderId))),
      listForDriver: (driverId) => call(() => byNewest(db().rides.filter((r) => r.driver_id === driverId))),

      quote: (pickup, dropoff) =>
        call(() => {
          const route = estimateRoute(pickup, dropoff);
          const nearby = freeDriversNear(db(), pickup).length;
          return VEHICLE_TYPES.map((type) => calculateFare(route, type, nearby));
        }),

      request: (request) => call(() => insertRide(request)),

      simulateRequest: (near) =>
        call(() => {
          const pickup = nearestPlace(near) ?? PLACES[0];
          const others = PLACES.filter((p) => p.id !== pickup.id);
          const dropoff = others[Math.floor(random() * others.length)];
          const rider = OTHER_RIDERS[Math.floor(random() * OTHER_RIDERS.length)];
          return insertRide({ riderId: rider.userId, pickup, dropoff, vehicleType: "economy" });
        }),

      start: (rideId) =>
        call(() => {
          const ride = findRide(rideId);
          if (ride.status !== "accepted" || !ride.driver_id) {
            throw new DemoServiceError("Only an accepted ride with a driver can start.", "invalid_state");
          }
          return patchRide(rideId, { status: "in_progress", started_at: stamp() });
        }),

      complete: (rideId) =>
        call(() => {
          const ride = findRide(rideId);
          if (ride.status !== "in_progress") {
            throw new DemoServiceError("Only a ride in progress can be completed.", "invalid_state");
          }
          const dropoff =
            ride.dropoff_lat != null && ride.dropoff_lng != null ? { lat: ride.dropoff_lat, lng: ride.dropoff_lng } : undefined;
          return patchRide(rideId, { status: "completed", completed_at: stamp() }, releaseDriver(ride, dropoff));
        }),

      cancel: (rideId, by, reason) =>
        call(() => {
          const ride = findRide(rideId);
          if (ride.status === "completed" || ride.status === "cancelled") {
            throw new DemoServiceError("This ride has already ended.", "invalid_state");
          }
          return patchRide(
            rideId,
            { status: "cancelled", cancelled_at: stamp(), cancelled_by_role: by, failure_reason: reason?.trim() || null },
            releaseDriver(ride)
          );
        }),

      rate: (rideId, rating) =>
        call(() => {
          if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
            throw new DemoServiceError("A rating is a whole number from 1 to 5.", "invalid");
          }
          if (findRide(rideId).status !== "completed") {
            throw new DemoServiceError("Only a completed ride can be rated.", "invalid_state");
          }
          return patchRide(rideId, { rating });
        }),
    },

    matching: {
      assign: async (rideId) => {
        await sleep(pickDelay(matchDelayMs));
        return call(() => {
          const ride = findRide(rideId);
          if (ride.status !== "requested") {
            throw new DemoServiceError("Only a requested ride can be matched.", "invalid_state");
          }
          const state = db();
          const pickup = { lat: ride.pickup_lat ?? 0, lng: ride.pickup_lng ?? 0 };
          const candidate = freeDriversNear(state, pickup)
            .filter(({ location }) => location.driver_id !== ride.rider_id)
            .map((entry) => ({ ...entry, details: driverDetails(state, entry.location.driver_id) }))
            .find(({ details }) => details?.vehicle.vehicle_type === ride.vehicle_type);

          if (!candidate?.details) {
            patchRide(rideId, { status: "declined", failure_reason: NO_DRIVER_REASON });
            return null;
          }

          const { location, distanceKm, details } = candidate;
          const acceptedAt = stamp();
          const matched = patchRide(
            rideId,
            { status: "accepted", driver_id: location.driver_id, vehicle_id: details.vehicle.id, accepted_at: acceptedAt },
            (current) => ({
              ...current,
              driverLocations: current.driverLocations.map((l) =>
                l.id === location.id ? { ...l, ride_id: rideId, updated_at: acceptedAt } : l
              ),
            })
          );
          return {
            ...details,
            ride: matched,
            location: { ...location, ride_id: rideId, updated_at: acceptedAt },
            distanceKm,
          };
        });
      },

      accept: (rideId, driverId) =>
        call(() => {
          const ride = findRide(rideId);
          if (ride.status !== "requested") {
            throw new DemoServiceError("That ride is no longer available.", "invalid_state");
          }
          const state = db();
          const details = driverDetails(state, driverId);
          if (!details) throw new DemoServiceError(`Driver ${driverId} was not found.`, "not_found");
          const location = state.driverLocations.find((l) => l.driver_id === driverId);
          if (!location || location.ride_id) {
            throw new DemoServiceError("Go online and finish your current trip before accepting another.", "invalid_state");
          }
          const acceptedAt = stamp();
          return patchRide(
            rideId,
            { status: "accepted", driver_id: driverId, vehicle_id: details.vehicle.id, accepted_at: acceptedAt },
            (current) => ({
              ...current,
              driverLocations: current.driverLocations.map((l) =>
                l.driver_id === driverId ? { ...l, ride_id: rideId, updated_at: acceptedAt } : l
              ),
            })
          );
        }),
    },

    drivers: {
      get: (driverId) => call(() => driverDetails(db(), driverId)),
      locations: () => call(() => db().driverLocations),
      nearby: (center, radiusKm = MATCH_RADIUS_KM) =>
        call(() => freeDriversNear(db(), center, radiusKm).map(({ location }) => location)),

      setLocation: (driverId, { lat, lng, heading = null, speed = null }) =>
        call(() => {
          const at = stamp();
          const existing = db().driverLocations.find((l) => l.driver_id === driverId);
          const location: DriverLocation = {
            id: existing?.id ?? `location-${driverId}`,
            driver_id: driverId,
            lat,
            lng,
            heading,
            speed,
            ride_id: existing?.ride_id ?? null,
            recorded_at: at,
            updated_at: at,
          };
          store.update((current) => ({
            ...current,
            driverLocations: existing
              ? current.driverLocations.map((l) => (l.driver_id === driverId ? location : l))
              : [...current.driverLocations, location],
          }));
          return location;
        }),

      goOffline: (driverId) =>
        call(() => {
          store.update((current) => ({
            ...current,
            driverLocations: current.driverLocations.filter((l) => l.driver_id !== driverId),
          }));
        }),
    },

    payments: {
      cards: DEMO_CARDS,
      charge: (cardId, amount) =>
        call(() => {
          const card = DEMO_CARDS.find((c) => c.id === cardId);
          if (!card) throw new DemoServiceError(`Card ${cardId} is not a demo card.`, "not_found");
          const approved = card.outcome === "approved";
          return {
            id: newId("payment"),
            cardId,
            amount,
            status: approved ? "paid" : "failed",
            reason: approved ? null : "Your card was declined. Choose another payment method.",
          };
        }),
    },

    subscribe: (listener) => store.subscribe(listener),
    reset: () => store.reset(),
  };
};
