import { useEffect, useState, useRef } from "react";

export interface GeoPosition {
  lat: number;
  lng: number;
  heading: number | null;
  accuracy: number;
}

/**
 * Watches the browser's geolocation. Returns null until the first fix.
 * Falls back gracefully if permission is denied or unavailable.
 */
export const useGeolocation = (enabled: boolean = true) => {
  const [position, setPosition] = useState<GeoPosition | null>(null);
  const [error, setError] = useState<string | null>(null);
  const watchRef = useRef<number | null>(null);
  const prevLatRef = useRef<number | null>(null);
  const prevLngRef = useRef<number | null>(null);

  useEffect(() => {
    if (!enabled || !navigator.geolocation) {
      setError("Geolocation not available");
      return;
    }

    const onSuccess = (pos: GeolocationPosition) => {
      const { latitude, longitude, heading, accuracy } = pos.coords;

      // Compute heading from movement if device doesn't provide it
      let computedHeading = heading;
      if (computedHeading == null && prevLatRef.current != null && prevLngRef.current != null) {
        const dLat = latitude - prevLatRef.current;
        const dLng = longitude - prevLngRef.current;
        if (Math.abs(dLat) > 0.00001 || Math.abs(dLng) > 0.00001) {
          computedHeading = (Math.atan2(dLng, dLat) * 180) / Math.PI;
          if (computedHeading < 0) computedHeading += 360;
        }
      }
      prevLatRef.current = latitude;
      prevLngRef.current = longitude;

      setPosition({
        lat: latitude,
        lng: longitude,
        heading: computedHeading ?? 0,
        accuracy,
      });
      setError(null);
    };

    const onError = (err: GeolocationPositionError) => {
      setError(err.message);
    };

    watchRef.current = navigator.geolocation.watchPosition(onSuccess, onError, {
      enableHighAccuracy: true,
      maximumAge: 3000,
      timeout: 10000,
    });

    return () => {
      if (watchRef.current != null) {
        navigator.geolocation.clearWatch(watchRef.current);
      }
    };
  }, [enabled]);

  return { position, error };
};
