export type VehicleType = "economy" | "comfort" | "premium";

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface RouteEstimate {
  distanceKm: number;
  durationMinutes: number;
}

export interface FareBreakdown {
  baseFare: number;
  distanceCost: number;
  timeCost: number;
  surgeMultiplier: number;
  bookingFee: number;
  subtotal: number;
  total: number;
}

export interface FareEstimate extends RouteEstimate {
  vehicleType: VehicleType;
  nearbyDrivers: number;
  breakdown: FareBreakdown;
}

const ZAR_FORMATTER = new Intl.NumberFormat("en-ZA", {
  style: "currency",
  currency: "ZAR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

interface VehiclePricing {
  label: string;
  description: string;
  seats: number;
  perKmRate: number;
  perMinuteRate: number;
  multiplier: number;
  etaMinutes: number;
}

const BASE_FARE = 14;
const AVERAGE_CITY_SPEED_KMH = 28;

export const VEHICLE_PRICING: Record<VehicleType, VehiclePricing> = {
  economy: {
    label: "JRide",
    description: "Affordable rides",
    seats: 4,
    perKmRate: 8.2,
    perMinuteRate: 1.35,
    multiplier: 1,
    etaMinutes: 3,
  },
  comfort: {
    label: "JRide Comfort",
    description: "Extra comfort",
    seats: 4,
    perKmRate: 10.4,
    perMinuteRate: 1.6,
    multiplier: 1.25,
    etaMinutes: 5,
  },
  premium: {
    label: "JRide Premium",
    description: "Premium rides",
    seats: 4,
    perKmRate: 13.8,
    perMinuteRate: 2.1,
    multiplier: 1.6,
    etaMinutes: 7,
  },
};

export const roundCurrency = (value: number) => Number(value.toFixed(2));

export const formatCurrencyZAR = (value: number | null | undefined) => {
  if (value == null || Number.isNaN(value)) {
    return "R0.00";
  }

  return ZAR_FORMATTER.format(value);
};

export const haversineDistanceKm = (from: Coordinates, to: Coordinates) => {
  const earthRadiusKm = 6371;
  const dLat = ((to.lat - from.lat) * Math.PI) / 180;
  const dLng = ((to.lng - from.lng) * Math.PI) / 180;
  const lat1 = (from.lat * Math.PI) / 180;
  const lat2 = (to.lat * Math.PI) / 180;

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;

  return 2 * earthRadiusKm * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

export const estimateRoute = (from: Coordinates, to: Coordinates): RouteEstimate => {
  const distanceKm = Number(Math.max(haversineDistanceKm(from, to), 0.8).toFixed(1));
  const durationMinutes = Math.max(
    Math.round((distanceKm / AVERAGE_CITY_SPEED_KMH) * 60 + 4),
    4
  );

  return {
    distanceKm,
    durationMinutes,
  };
};

export const getSurgeMultiplier = (nearbyDrivers: number) => {
  if (nearbyDrivers >= 8) return 1;
  if (nearbyDrivers >= 5) return 1.08;
  if (nearbyDrivers >= 3) return 1.18;
  if (nearbyDrivers >= 2) return 1.28;
  if (nearbyDrivers >= 1) return 1.42;
  return 1.65;
};

export const calculateFare = (
  route: RouteEstimate,
  vehicleType: VehicleType,
  nearbyDrivers: number
): FareEstimate => {
  const pricing = VEHICLE_PRICING[vehicleType];
  const surgeMultiplier = getSurgeMultiplier(nearbyDrivers);

  const baseFare = BASE_FARE;
  const distanceCost = route.distanceKm * pricing.perKmRate;
  const timeCost = 0;
  const bookingFee = 0;
  const subtotal = (baseFare + distanceCost) * pricing.multiplier;
  const surgedSubtotal = subtotal * surgeMultiplier;
  const total = surgedSubtotal + bookingFee;

  return {
    ...route,
    vehicleType,
    nearbyDrivers,
    breakdown: {
      baseFare: roundCurrency(baseFare * pricing.multiplier),
      distanceCost: roundCurrency(distanceCost * pricing.multiplier),
      timeCost: roundCurrency(timeCost),
      surgeMultiplier: roundCurrency(surgeMultiplier),
      bookingFee: roundCurrency(bookingFee),
      subtotal: roundCurrency(surgedSubtotal),
      total: roundCurrency(total),
    },
  };
};
