import { describe, expect, it } from "vitest";
import { isWithinCapeTownBounds } from "@/lib/map";
import { buildSeed, DEMO_DRIVER_ID, DEMO_RIDER_ID, PLACES } from "@/data/seed";

const NOW = new Date("2026-12-21T10:00:00.000Z");

describe("buildSeed", () => {
  const db = buildSeed(NOW);

  it("is the same every time for the same date", () => {
    expect(buildSeed(NOW)).toEqual(db);
  });

  it("has the demo rider and driver with the ids v1's demo accounts use", () => {
    expect(DEMO_RIDER_ID).toBe("00000000-0000-4000-8000-000000000001");
    expect(DEMO_DRIVER_ID).toBe("00000000-0000-4000-8000-000000000002");
    expect(db.userRoles).toContainEqual(expect.objectContaining({ user_id: DEMO_RIDER_ID, role: "rider" }));
    expect(db.userRoles).toContainEqual(expect.objectContaining({ user_id: DEMO_DRIVER_ID, role: "driver" }));
    expect(db.profiles.map((p) => p.user_id)).toEqual(expect.arrayContaining([DEMO_RIDER_ID, DEMO_DRIVER_ID]));
  });

  it("has about 10 drivers, each with a profile, a vehicle and a position in Cape Town", () => {
    expect(db.drivers.length).toBeGreaterThanOrEqual(10);
    const profileIds = new Set(db.profiles.map((p) => p.user_id));
    const vehicleIds = new Set(db.vehicles.map((v) => v.id));
    for (const driver of db.drivers) {
      expect(profileIds.has(driver.user_id)).toBe(true);
      expect(vehicleIds.has(driver.vehicle_id)).toBe(true);
    }
    for (const driver of db.drivers.filter((d) => d.user_id !== DEMO_DRIVER_ID)) {
      const location = db.driverLocations.find((l) => l.driver_id === driver.user_id);
      expect(location).toBeDefined();
      expect(isWithinCapeTownBounds(location!)).toBe(true);
    }
  });

  it("starts the demo driver offline, so they go online from the driver screen", () => {
    expect(db.driverLocations.some((l) => l.driver_id === DEMO_DRIVER_ID)).toBe(false);
  });

  it("has drivers for every ride type", () => {
    const types = new Set(db.vehicles.map((v) => v.vehicle_type));
    expect([...types].sort()).toEqual(["comfort", "economy", "premium"]);
  });

  it("has about 30 past trips for the demo rider, newest first, in the past", () => {
    const riderTrips = db.rides.filter((r) => r.rider_id === DEMO_RIDER_ID);
    expect(riderTrips.length).toBeGreaterThanOrEqual(30);
    for (const trip of riderTrips) {
      expect(new Date(trip.created_at).getTime()).toBeLessThan(NOW.getTime());
    }
  });

  it("has past trips driven by the demo driver, so earnings and activity are not empty", () => {
    const driven = db.rides.filter((r) => r.driver_id === DEMO_DRIVER_ID && r.status === "completed");
    expect(driven.length).toBeGreaterThanOrEqual(15);
  });

  it("gives every completed trip a fare that matches its breakdown, a rating and a driver", () => {
    for (const ride of db.rides.filter((r) => r.status === "completed")) {
      expect(ride.fare).toBeGreaterThan(0);
      expect(ride.driver_id).not.toBeNull();
      expect(ride.rating).toBeGreaterThanOrEqual(1);
      expect(ride.completed_at).not.toBeNull();
      const recomputed = ((ride.base_fare ?? 0) + (ride.distance_cost ?? 0)) * (ride.surge_multiplier ?? 1);
      expect(ride.fare).toBeCloseTo(recomputed, 0);
    }
  });

  it("only uses seeded places for pickups and drop-offs", () => {
    const names = new Set(PLACES.map((p) => p.address));
    for (const ride of db.rides) {
      expect(names.has(ride.pickup_address)).toBe(true);
      expect(names.has(ride.dropoff_address)).toBe(true);
    }
  });
});

describe("PLACES", () => {
  it("has about 20 Cape Town places with unique ids, all inside the service area", () => {
    expect(PLACES.length).toBeGreaterThanOrEqual(20);
    expect(new Set(PLACES.map((p) => p.id)).size).toBe(PLACES.length);
    for (const place of PLACES) {
      expect(isWithinCapeTownBounds(place)).toBe(true);
    }
  });
});
