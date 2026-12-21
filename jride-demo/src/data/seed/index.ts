import { calculateFare, estimateRoute, type VehicleType } from "@/lib/fare";
import type { DemoDatabase, DriverLocation, Profile, Ride } from "@/data/types";
import { PLACES } from "./places";
import { DEMO_DRIVER_ID, DEMO_RIDER, DEMO_RIDER_ID, DRIVERS, OTHER_RIDERS, type SeedPerson } from "./people";

export { PLACES } from "./places";
export { DEMO_DRIVER_ID, DEMO_RIDER_ID, DEMO_RIDER, DRIVERS } from "./people";

/** Bump when the shape of DemoDatabase changes, so old saved demos are replaced by a fresh seed. */
export const DEMO_SCHEMA_VERSION = 1;

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const RIDER_TRIPS = 32;
const DRIVER_TRIPS = 20;

/** Small seeded random generator (mulberry32), so the seed data is the same on every load. */
const createRandom = (seed: number) => {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const iso = (time: number) => new Date(time).toISOString();

const toProfile = (person: SeedPerson, createdAt: string): Profile => ({
  id: `profile-${person.userId}`,
  user_id: person.userId,
  account_status: "active",
  display_name: person.displayName,
  full_name: person.fullName,
  email: person.email,
  phone: person.phone,
  avatar_url: null,
  profile_photo_url: null,
  date_of_birth: null,
  home_address: null,
  home_lat: null,
  home_lng: null,
  work_address: null,
  work_lat: null,
  work_lng: null,
  created_at: createdAt,
  updated_at: createdAt,
});

interface TripPlan {
  index: number;
  riderId: string;
  driverId: string | null;
  vehicleType: VehicleType;
  startedAgoMs: number;
  cancelled: boolean;
}

export const buildSeed = (now: Date = new Date()): DemoDatabase => {
  const random = createRandom(20261221);
  const pick = <T,>(items: readonly T[]) => items[Math.floor(random() * items.length)];
  const nowMs = now.getTime();
  const createdAt = iso(nowMs - 180 * DAY);

  const people: SeedPerson[] = [DEMO_RIDER, ...OTHER_RIDERS, ...DRIVERS];
  const profiles = people.map((person) => toProfile(person, createdAt));
  const userRoles = people.map((person) => ({ id: `role-${person.userId}`, user_id: person.userId, role: person.role }));

  const vehicles = DRIVERS.map((driver) => ({
    id: `vehicle-${driver.userId}`,
    driver_id: driver.userId,
    make: driver.vehicle.make,
    model: driver.vehicle.model,
    color: driver.vehicle.color,
    plate: driver.vehicle.plate,
    vehicle_type: driver.vehicle.type,
  }));

  const drivers = DRIVERS.map((driver) => ({
    user_id: driver.userId,
    vehicle_id: `vehicle-${driver.userId}`,
    rating: driver.rating,
    total_trips: driver.totalTrips,
  }));

  // The demo driver starts offline; they go online from the driver screen.
  const driverLocations: DriverLocation[] = DRIVERS.filter((driver) => driver.userId !== DEMO_DRIVER_ID).map(
    (driver) => ({
      id: `location-${driver.userId}`,
      driver_id: driver.userId,
      lat: driver.position.lat,
      lng: driver.position.lng,
      heading: driver.position.heading,
      speed: null,
      ride_id: null,
      recorded_at: iso(nowMs),
      updated_at: iso(nowMs),
    })
  );

  const driverFor = (type: VehicleType) => pick(DRIVERS.filter((driver) => driver.vehicle.type === type)).userId;

  const plans: TripPlan[] = [];
  for (let i = 0; i < RIDER_TRIPS; i += 1) {
    const vehicleType = pick<VehicleType>(["economy", "economy", "economy", "comfort", "premium"]);
    const cancelled = i === 5 || i === 17;
    plans.push({
      index: plans.length,
      riderId: DEMO_RIDER_ID,
      driverId: cancelled ? null : driverFor(vehicleType),
      vehicleType,
      // Spread over the last 60 days, at least 4 hours ago, so every trip has finished.
      startedAgoMs: (i / RIDER_TRIPS) * 60 * DAY + 4 * 60 * MINUTE + Math.floor(random() * 6 * 60) * MINUTE,
      cancelled,
    });
  }
  for (let i = 0; i < DRIVER_TRIPS; i += 1) {
    plans.push({
      index: plans.length,
      riderId: pick(OTHER_RIDERS).userId,
      driverId: DEMO_DRIVER_ID,
      vehicleType: "economy",
      // Mostly this week and last, so driver earnings have recent numbers.
      startedAgoMs: (i / DRIVER_TRIPS) * 14 * DAY + 4 * 60 * MINUTE + Math.floor(random() * 4 * 60) * MINUTE,
      cancelled: false,
    });
  }

  const rides: Ride[] = plans.map((plan) => {
    const pickup = pick(PLACES);
    const dropoff = pick(PLACES.filter((place) => place.id !== pickup.id));
    const route = estimateRoute(pickup, dropoff);
    const fare = calculateFare(route, plan.vehicleType, pick([3, 5, 8, 8, 8]));
    const requestedMs = nowMs - plan.startedAgoMs;
    const acceptedMs = requestedMs + 2 * MINUTE;
    const startedMs = acceptedMs + 6 * MINUTE;
    const completedMs = startedMs + route.durationMinutes * MINUTE;

    return {
      id: `seed-ride-${String(plan.index + 1).padStart(3, "0")}`,
      rider_id: plan.riderId,
      driver_id: plan.driverId,
      vehicle_id: plan.driverId ? `vehicle-${plan.driverId}` : null,
      vehicle_type: plan.vehicleType,
      status: plan.cancelled ? "cancelled" : "completed",
      pickup_address: pickup.address,
      pickup_lat: pickup.lat,
      pickup_lng: pickup.lng,
      dropoff_address: dropoff.address,
      dropoff_lat: dropoff.lat,
      dropoff_lng: dropoff.lng,
      distance_km: route.distanceKm,
      duration_minutes: route.durationMinutes,
      base_fare: fare.breakdown.baseFare,
      distance_cost: fare.breakdown.distanceCost,
      time_cost: fare.breakdown.timeCost,
      booking_fee: fare.breakdown.bookingFee,
      surge_multiplier: fare.breakdown.surgeMultiplier,
      fare: fare.breakdown.total,
      rating: plan.cancelled ? null : pick([4, 5, 5, 5]),
      failure_reason: null,
      promotion_id: null,
      cancelled_by_role: plan.cancelled ? "rider" : null,
      requested_at: iso(requestedMs),
      accepted_at: plan.cancelled ? null : iso(acceptedMs),
      started_at: plan.cancelled ? null : iso(startedMs),
      completed_at: plan.cancelled ? null : iso(completedMs),
      cancelled_at: plan.cancelled ? iso(requestedMs + MINUTE) : null,
      created_at: iso(requestedMs),
      updated_at: iso(plan.cancelled ? requestedMs + MINUTE : completedMs),
    };
  });

  rides.sort((a, b) => b.created_at.localeCompare(a.created_at));

  return {
    version: DEMO_SCHEMA_VERSION,
    profiles,
    userRoles,
    drivers,
    vehicles,
    driverLocations,
    rides,
  };
};
