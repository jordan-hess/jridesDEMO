import { describe, expect, it } from "vitest";
import {
  calculateFare,
  estimateRoute,
  formatCurrencyZAR,
  getSurgeMultiplier,
  haversineDistanceKm,
} from "@/lib/fare";

const WATERFRONT = { lat: -33.9036, lng: 18.4207 };
const AIRPORT = { lat: -33.9696, lng: 18.5972 };

describe("haversineDistanceKm", () => {
  it("is zero for the same point", () => {
    expect(haversineDistanceKm(WATERFRONT, WATERFRONT)).toBe(0);
  });

  it("measures the V&A Waterfront to the airport at about 18 km in a straight line", () => {
    expect(haversineDistanceKm(WATERFRONT, AIRPORT)).toBeCloseTo(17.9, 0);
  });
});

describe("estimateRoute", () => {
  it("uses a 0.8 km minimum for very short trips", () => {
    expect(estimateRoute(WATERFRONT, WATERFRONT)).toEqual({ distanceKm: 0.8, durationMinutes: 6 });
  });

  it("rounds distance to one decimal and adds 4 minutes to the drive time at 28 km/h", () => {
    const route = estimateRoute(WATERFRONT, AIRPORT);
    expect(route.distanceKm).toBe(17.9);
    expect(route.durationMinutes).toBe(Math.round((17.9 / 28) * 60 + 4));
  });
});

describe("getSurgeMultiplier", () => {
  it.each([
    [10, 1],
    [8, 1],
    [5, 1.08],
    [3, 1.18],
    [2, 1.28],
    [1, 1.42],
    [0, 1.65],
  ])("with %i nearby drivers is %f", (drivers, multiplier) => {
    expect(getSurgeMultiplier(drivers)).toBe(multiplier);
  });
});

describe("calculateFare", () => {
  const route = { distanceKm: 10, durationMinutes: 25 };

  it("prices JRide as R14 base plus R8.20 a km with no surge", () => {
    const fare = calculateFare(route, "economy", 8);
    expect(fare.breakdown).toMatchObject({
      baseFare: 14,
      distanceCost: 82,
      surgeMultiplier: 1,
      bookingFee: 0,
      total: 96,
    });
  });

  it("applies the vehicle multiplier to base and distance", () => {
    const comfort = calculateFare(route, "comfort", 8).breakdown;
    expect(comfort.baseFare).toBe(17.5);
    expect(comfort.distanceCost).toBe(130);
    expect(comfort.total).toBe(147.5);
  });

  it("applies surge on top of the vehicle price", () => {
    const fare = calculateFare(route, "economy", 0);
    expect(fare.breakdown.total).toBe(Number((96 * 1.65).toFixed(2)));
  });

  it("orders the three ride types from cheapest to dearest", () => {
    const totals = (["economy", "comfort", "premium"] as const).map(
      (type) => calculateFare(route, type, 5).breakdown.total
    );
    expect([...totals].sort((a, b) => a - b)).toEqual(totals);
  });
});

describe("formatCurrencyZAR", () => {
  it("shows R0.00 for missing values", () => {
    expect(formatCurrencyZAR(null)).toBe("R0.00");
    expect(formatCurrencyZAR(Number.NaN)).toBe("R0.00");
  });

  it("formats rand with two decimals", () => {
    expect(formatCurrencyZAR(96)).toMatch(/^R\s?96[,.]00$/);
  });
});
