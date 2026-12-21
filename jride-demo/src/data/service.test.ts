import { beforeEach, describe, expect, it, vi } from "vitest";
import { createDemoService, DemoServiceError, type DemoService } from "@/data/service";
import { createDemoStore, type KeyValueStorage } from "@/data/store";
import { buildSeed, DEMO_DRIVER_ID, DEMO_RIDER_ID, PLACES } from "@/data/seed";

const NOW = new Date("2026-12-21T10:00:00.000Z");

const memoryStorage = (): KeyValueStorage => {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
};

const place = (id: string) => {
  const found = PLACES.find((p) => p.id === id);
  if (!found) throw new Error(`no seeded place ${id}`);
  return found;
};

let service: DemoService;

beforeEach(() => {
  const store = createDemoStore({ storage: memoryStorage(), seed: () => buildSeed(NOW) });
  service = createDemoService({ store, now: () => NOW, latency: { minMs: 0, maxMs: 0 }, matchDelayMs: 0 });
});

describe("profiles and roles", () => {
  it("returns the demo rider's profile and role", async () => {
    const profile = await service.profiles.get(DEMO_RIDER_ID);
    expect(profile?.display_name).toBeTruthy();
    expect(await service.roles.get(DEMO_RIDER_ID)).toEqual(["rider"]);
  });

  it("returns several profiles at once, skipping unknown ids", async () => {
    const profiles = await service.profiles.list([DEMO_RIDER_ID, DEMO_DRIVER_ID, "nobody"]);
    expect(profiles.map((p) => p.user_id).sort()).toEqual([DEMO_RIDER_ID, DEMO_DRIVER_ID].sort());
  });

  it("updates a profile and stamps updated_at", async () => {
    const updated = await service.profiles.update(DEMO_RIDER_ID, { display_name: "Thandi" });
    expect(updated.display_name).toBe("Thandi");
    expect(updated.updated_at).toBe(NOW.toISOString());
    expect((await service.profiles.get(DEMO_RIDER_ID))?.display_name).toBe("Thandi");
  });

  it("rejects an update to an unknown profile", async () => {
    await expect(service.profiles.update("nobody", { display_name: "x" })).rejects.toBeInstanceOf(DemoServiceError);
  });
});

describe("places", () => {
  it("finds places by name or address, case-insensitively", async () => {
    const results = await service.places.search("waterfront");
    expect(results.map((p) => p.id)).toContain("va-waterfront");
  });

  it("returns every place for an empty query", async () => {
    expect(await service.places.search("  ")).toHaveLength(PLACES.length);
  });
});

describe("rides", () => {
  it("lists the rider's trips newest first", async () => {
    const rides = await service.rides.listForRider(DEMO_RIDER_ID);
    expect(rides.length).toBeGreaterThanOrEqual(30);
    const times = rides.map((r) => new Date(r.created_at).getTime());
    expect([...times].sort((a, b) => b - a)).toEqual(times);
  });

  it("lists the driver's trips", async () => {
    const rides = await service.rides.listForDriver(DEMO_DRIVER_ID);
    expect(rides.every((r) => r.driver_id === DEMO_DRIVER_ID)).toBe(true);
  });

  it("quotes all three ride types with fare.ts prices", async () => {
    const quotes = await service.rides.quote(place("va-waterfront"), place("ct-airport"));
    expect(quotes.map((q) => q.vehicleType)).toEqual(["economy", "comfort", "premium"]);
    expect(quotes[0].breakdown.total).toBeLessThan(quotes[2].breakdown.total);
  });

  it("walks a ride through request, match, start, complete and rate", async () => {
    const listener = vi.fn();
    service.subscribe(listener);

    const requested = await service.rides.request({
      riderId: DEMO_RIDER_ID,
      pickup: place("va-waterfront"),
      dropoff: place("camps-bay"),
      vehicleType: "economy",
    });
    expect(requested.status).toBe("requested");
    expect(requested.fare).toBeGreaterThan(0);
    expect(requested.pickup_address).toBe(place("va-waterfront").address);

    const match = await service.matching.assign(requested.id);
    expect(match).not.toBeNull();
    expect(match!.ride.status).toBe("accepted");
    expect(match!.vehicle.vehicle_type).toBe("economy");

    const busy = (await service.drivers.locations()).find((l) => l.driver_id === match!.ride.driver_id);
    expect(busy?.ride_id).toBe(requested.id);

    expect((await service.rides.start(requested.id)).status).toBe("in_progress");
    const done = await service.rides.complete(requested.id);
    expect(done.status).toBe("completed");
    expect(done.completed_at).toBe(NOW.toISOString());

    const freed = (await service.drivers.locations()).find((l) => l.driver_id === match!.ride.driver_id);
    expect(freed?.ride_id).toBeNull();

    expect((await service.rides.rate(requested.id, 5)).rating).toBe(5);
    expect(listener).toHaveBeenCalled();
  });

  it("matches the nearest free driver with the right vehicle type", async () => {
    const ride = await service.rides.request({
      riderId: DEMO_RIDER_ID,
      pickup: place("va-waterfront"),
      dropoff: place("ct-airport"),
      vehicleType: "premium",
    });
    const match = await service.matching.assign(ride.id);
    expect(match!.vehicle.vehicle_type).toBe("premium");
    expect(match!.distanceKm).toBeGreaterThanOrEqual(0);
  });

  it("returns null and declines the ride when no driver of that type is free", async () => {
    const pickup = place("va-waterfront");
    const dropoff = place("ct-airport");
    // Keep matching premium rides until every premium driver is busy.
    for (let i = 0; i < 20; i += 1) {
      const ride = await service.rides.request({ riderId: DEMO_RIDER_ID, pickup, dropoff, vehicleType: "premium" });
      const match = await service.matching.assign(ride.id);
      if (!match) {
        const declined = await service.rides.get(ride.id);
        expect(declined?.status).toBe("declined");
        expect(declined?.failure_reason).toBeTruthy();
        return;
      }
    }
    throw new Error("expected premium drivers to run out");
  });

  it("cancels a ride, records who cancelled, and frees the driver", async () => {
    const ride = await service.rides.request({
      riderId: DEMO_RIDER_ID,
      pickup: place("va-waterfront"),
      dropoff: place("camps-bay"),
      vehicleType: "economy",
    });
    const match = await service.matching.assign(ride.id);
    const cancelled = await service.rides.cancel(ride.id, "rider", "Changed my plans");
    expect(cancelled.status).toBe("cancelled");
    expect(cancelled.cancelled_by_role).toBe("rider");
    const location = (await service.drivers.locations()).find((l) => l.driver_id === match!.ride.driver_id);
    expect(location?.ride_id).toBeNull();
  });

  it("refuses to rate a ride outside 1 to 5", async () => {
    const [ride] = await service.rides.listForRider(DEMO_RIDER_ID);
    await expect(service.rides.rate(ride.id, 6)).rejects.toBeInstanceOf(DemoServiceError);
  });

  it("refuses to start a ride that has no driver", async () => {
    const ride = await service.rides.request({
      riderId: DEMO_RIDER_ID,
      pickup: place("va-waterfront"),
      dropoff: place("camps-bay"),
      vehicleType: "economy",
    });
    await expect(service.rides.start(ride.id)).rejects.toBeInstanceOf(DemoServiceError);
  });
});

describe("driver side", () => {
  it("creates a request from another seeded rider at the place nearest the driver", async () => {
    const near = place("ct-station");
    const ride = await service.rides.simulateRequest(near);
    expect(ride.status).toBe("requested");
    expect(ride.rider_id).not.toBe(DEMO_RIDER_ID);
    const rider = await service.profiles.get(ride.rider_id);
    expect(await service.roles.get(ride.rider_id)).toEqual(["rider"]);
    expect(rider?.display_name).toBeTruthy();
    expect(ride.pickup_address).toBe(near.address);
    expect(ride.dropoff_address).not.toBe(near.address);
  });

  it("lets an online driver accept a request and links their location to it", async () => {
    await service.drivers.setLocation(DEMO_DRIVER_ID, place("ct-station"));
    const request = await service.rides.simulateRequest(place("ct-station"));
    const accepted = await service.matching.accept(request.id, DEMO_DRIVER_ID);
    expect(accepted.status).toBe("accepted");
    expect(accepted.driver_id).toBe(DEMO_DRIVER_ID);
    const locations = await service.drivers.locations();
    expect(locations.find((l) => l.driver_id === DEMO_DRIVER_ID)?.ride_id).toBe(request.id);
  });

  it("refuses an accept from a driver who is offline", async () => {
    const request = await service.rides.simulateRequest(place("ct-station"));
    await expect(service.matching.accept(request.id, DEMO_DRIVER_ID)).rejects.toMatchObject({ code: "invalid_state" });
  });

  it("stores the rider's accepted quote and charged amount", async () => {
    const [quote] = await service.rides.quote(place("ct-station"), place("camps-bay"));
    const ride = await service.rides.request({
      riderId: DEMO_RIDER_ID,
      pickup: place("ct-station"),
      dropoff: place("camps-bay"),
      vehicleType: "economy",
      quote: { ...quote, breakdown: { ...quote.breakdown, surgeMultiplier: 1.42 } },
      fare: 0,
    });
    expect(ride.surge_multiplier).toBe(1.42);
    expect(ride.fare).toBe(0);
  });
});

describe("drivers", () => {
  it("returns a driver with profile, rating and vehicle", async () => {
    const driver = await service.drivers.get(DEMO_DRIVER_ID);
    expect(driver?.profile.user_id).toBe(DEMO_DRIVER_ID);
    expect(driver?.vehicle.plate).toBeTruthy();
    expect(driver?.driver.rating).toBeGreaterThan(4);
  });

  it("moves a driver and takes them offline", async () => {
    await service.drivers.setLocation(DEMO_DRIVER_ID, { lat: -33.92, lng: 18.42, heading: 90 });
    let location = (await service.drivers.locations()).find((l) => l.driver_id === DEMO_DRIVER_ID);
    expect(location).toMatchObject({ lat: -33.92, lng: 18.42, heading: 90 });

    await service.drivers.goOffline(DEMO_DRIVER_ID);
    location = (await service.drivers.locations()).find((l) => l.driver_id === DEMO_DRIVER_ID);
    expect(location).toBeUndefined();
  });
});

describe("payments", () => {
  it("offers demo cards with no real card numbers", () => {
    expect(service.payments.cards.length).toBeGreaterThanOrEqual(2);
    for (const card of service.payments.cards) {
      expect(card.last4).toMatch(/^\d{4}$/);
      expect(JSON.stringify(card)).not.toMatch(/\d{12,}/);
    }
  });

  it("approves the approved card and declines the declined card", async () => {
    const approved = service.payments.cards.find((c) => c.outcome === "approved")!;
    const declined = service.payments.cards.find((c) => c.outcome === "declined")!;
    expect(await service.payments.charge(approved.id, 120)).toMatchObject({ status: "paid", amount: 120 });
    expect(await service.payments.charge(declined.id, 120)).toMatchObject({ status: "failed" });
  });
});

describe("reset", () => {
  it("puts the data back to the seed", async () => {
    await service.profiles.update(DEMO_RIDER_ID, { display_name: "Changed" });
    service.reset();
    expect((await service.profiles.get(DEMO_RIDER_ID))?.display_name).not.toBe("Changed");
  });
});

describe("latency and failures", () => {
  it("waits between the configured delays", async () => {
    vi.useFakeTimers();
    try {
      const store = createDemoStore({ storage: memoryStorage(), seed: () => buildSeed(NOW) });
      const slow = createDemoService({ store, now: () => NOW, latency: { minMs: 300, maxMs: 300 }, random: () => 0 });
      let settled = false;
      const pending = slow.profiles.get(DEMO_RIDER_ID).then(() => {
        settled = true;
      });
      await vi.advanceTimersByTimeAsync(299);
      expect(settled).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      await pending;
      expect(settled).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("fails a call with the configured failure rate", async () => {
    const store = createDemoStore({ storage: memoryStorage(), seed: () => buildSeed(NOW) });
    const flaky = createDemoService({
      store,
      now: () => NOW,
      latency: { minMs: 0, maxMs: 0 },
      failureRate: 1,
      random: () => 0,
    });
    await expect(flaky.rides.listForRider(DEMO_RIDER_ID)).rejects.toBeInstanceOf(DemoServiceError);
  });
});
