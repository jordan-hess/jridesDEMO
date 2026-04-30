import { useEffect, useRef, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { GeoPosition } from "./useGeolocation";

/**
 * Periodically upserts the driver's real location into driver_locations.
 */
export const useDriverLocationUpdater = (
  driverId: string | null,
  rideId: string | null,
  isActive: boolean,
  gpsPosition: GeoPosition | null
) => {
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const upsertLocation = useCallback(async () => {
    if (!driverId || !gpsPosition) return;

    await supabase
      .from("driver_locations")
      .upsert(
        {
          driver_id: driverId,
          lat: gpsPosition.lat,
          lng: gpsPosition.lng,
          heading: Math.round(gpsPosition.heading ?? 0),
          ride_id: rideId,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "driver_id" }
      );
  }, [driverId, gpsPosition, rideId]);

  useEffect(() => {
    if (!isActive || !driverId || !gpsPosition) {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }

    upsertLocation();
    intervalRef.current = setInterval(upsertLocation, 3000);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [gpsPosition, isActive, driverId, upsertLocation]);

  return { usingGps: !!gpsPosition };
};
