import { haversineDistanceKm, type Coordinates } from "@/lib/fare";
import { PLACES } from "@/data/seed/places";
import type { Place } from "@/data/types";

/** Seeded places whose name or address contains the query; all of them for an empty query. */
export const searchPlaces = (query: string, places: Place[] = PLACES): Place[] => {
  const needle = query.trim().toLowerCase();
  if (!needle) return places;
  return places.filter((p) => p.name.toLowerCase().includes(needle) || p.address.toLowerCase().includes(needle));
};

/** The closest seeded place to a point, or null when none is within maxKm. */
export const nearestPlace = (point: Coordinates, maxKm = Number.POSITIVE_INFINITY, places: Place[] = PLACES) => {
  let best: { place: Place; distanceKm: number } | null = null;
  for (const place of places) {
    const distanceKm = haversineDistanceKm(point, place);
    if (distanceKm <= maxKm && (!best || distanceKm < best.distanceKm)) best = { place, distanceKm };
  }
  return best?.place ?? null;
};
