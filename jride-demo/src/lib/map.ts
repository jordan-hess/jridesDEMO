import type { LatLngBoundsExpression, LatLngExpression } from "leaflet";

export interface GeoPoint {
  lat: number;
  lng: number;
}

export const CAPE_TOWN_CENTER: GeoPoint = {
  lat: -33.9249,
  lng: 18.4241,
};

export const CAPE_TOWN_BOUNDS: LatLngBoundsExpression = [
  [-34.95, 17.2],
  [-30.95, 24.95],
];

export const isWithinCapeTownBounds = ({ lat, lng }: GeoPoint) =>
  lat >= -34.95 && lat <= -30.95 && lng >= 17.2 && lng <= 24.95;

export const clampToCapeTown = (point: GeoPoint): GeoPoint => ({
  lat: Math.min(Math.max(point.lat, -34.95), -30.95),
  lng: Math.min(Math.max(point.lng, 17.2), 24.95),
});

export const getDistanceKm = (from: GeoPoint, to: GeoPoint) => {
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

export const isServiceableCapeTownDestination = (point: GeoPoint) =>
  isWithinCapeTownBounds(point);

export const getEffectiveMapCenter = (position?: GeoPoint | null): LatLngExpression => {
  if (!position) return [CAPE_TOWN_CENTER.lat, CAPE_TOWN_CENTER.lng];

  const safePosition = isServiceableCapeTownDestination(position)
    ? position
    : clampToCapeTown(position);

  return [safePosition.lat, safePosition.lng];
};
