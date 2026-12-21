import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ActiveRideProvider, useActiveRide } from "@/hooks/useActiveRide";
import { RiderAccountProvider } from "@/hooks/useRiderAccount";
import { DEMO_RIDER_ID, PLACES, demoService } from "@/data";
import { calculateFare, estimateRoute } from "@/lib/fare";

// The real demo service, with no waits, so the trip runs on fake timers only.
vi.mock("@/data", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/data")>();
  const { createDemoService } = await import("@/data/service");
  const { createDemoStore } = await import("@/data/store");
  return {
    ...actual,
    demoService: createDemoService({ store: createDemoStore(), latency: 0, matchDelayMs: 0 }),
  };
});

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ user: { id: "00000000-0000-4000-8000-000000000001" } }),
}));

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), message: vi.fn() }),
}));

const place = (id: string) => PLACES.find((p) => p.id === id)!;
const pickup = place("ct-station");
const dropoff = place("va-waterfront");
const quote = calculateFare(estimateRoute(pickup, dropoff), "economy", 5);

const request = {
  pickupLabel: pickup.address,
  pickupLocation: { lat: pickup.lat, lng: pickup.lng },
  dropoff: dropoff.address,
  destinationLocation: { lat: dropoff.lat, lng: dropoff.lng },
  selectedFareEstimate: quote,
};

const wrapper = ({ children }: { children: ReactNode }) => (
  <RiderAccountProvider>
    <ActiveRideProvider>{children}</ActiveRideProvider>
  </RiderAccountProvider>
);

/** Lets the trip's pending timers and promises run. */
const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  vi.useFakeTimers();
  window.localStorage.clear();
  demoService.reset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("useActiveRide", () => {
  it("plays a booked trip through to the end against the demo data", async () => {
    const { result } = renderHook(() => useActiveRide(), { wrapper });
    await advance(0);

    let started = false;
    await act(async () => {
      started = await result.current.startRideRequest(request);
    });
    expect(started).toBe(true);

    await advance(0);
    const ride = result.current.currentRide!;
    expect(ride.rideState).toBe("matched");
    expect(ride.driver?.name).toBeTruthy();
    expect(ride.driver?.plate).toBeTruthy();

    await advance(60_000);
    expect(result.current.currentRide?.rideState).toBe("completed");

    const stored = await demoService.rides.get(ride.id);
    expect(stored?.status).toBe("completed");
    expect(stored?.rider_id).toBe(DEMO_RIDER_ID);
    expect(stored?.fare).toBe(quote.breakdown.total);
    expect(stored?.driver_id).toBeTruthy();
  });

  it("stops at the confirm step when the declined demo card is chosen", async () => {
    window.localStorage.setItem(
      `jrides.riderAccount.${DEMO_RIDER_ID}`,
      JSON.stringify({ preferredPaymentMethod: "demo-mastercard-declined" })
    );
    const { result } = renderHook(() => useActiveRide(), { wrapper });
    await advance(0);
    const before = (await demoService.rides.listForRider(DEMO_RIDER_ID)).length;

    let started = true;
    await act(async () => {
      started = await result.current.startRideRequest(request);
    });

    expect(started).toBe(false);
    expect(result.current.currentRide).toBeNull();
    expect(await demoService.rides.listForRider(DEMO_RIDER_ID)).toHaveLength(before);
  });

  it("cancels the ride in the demo data when the rider cancels", async () => {
    const { result } = renderHook(() => useActiveRide(), { wrapper });
    await advance(0);

    await act(async () => {
      await result.current.startRideRequest(request);
    });
    await advance(0);
    const rideId = result.current.currentRide!.id;

    await act(async () => {
      await result.current.cancelRide();
    });
    await advance(60_000);

    expect(result.current.currentRide?.rideState).toBe("failed");
    const stored = await demoService.rides.get(rideId);
    expect(stored?.status).toBe("cancelled");
    expect(stored?.cancelled_by_role).toBe("rider");
  });
});
