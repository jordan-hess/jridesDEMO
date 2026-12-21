import { useEffect, useMemo, useState } from "react";
import { haversineDistanceKm, type Coordinates } from "@/lib/fare";
import { demoService, type DriverLocation } from "@/data";

export interface NearbyDriverLocation {
  driver_id: string;
  lat: number;
  lng: number;
  heading: number | null;
}

const DRIVER_RADIUS_KM = 30;

/** Free drivers within 30 km of a point, kept up to date as the demo data changes. */
export const useNearbyDrivers = (center: Coordinates | null) => {
  const [driverLocations, setDriverLocations] = useState<DriverLocation[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const refresh = async () => {
      try {
        const locations = await demoService.drivers.locations();
        if (active) setDriverLocations(locations);
      } catch {
        // Keep the last known positions.
      } finally {
        if (active) setLoading(false);
      }
    };

    void refresh();
    const unsubscribe = demoService.subscribe(() => void refresh());

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const nearbyDrivers = useMemo<NearbyDriverLocation[]>(() => {
    if (!center) return [];

    return driverLocations
      .filter((driver) => !driver.ride_id && haversineDistanceKm(center, driver) <= DRIVER_RADIUS_KM)
      .map(({ driver_id, lat, lng, heading }) => ({ driver_id, lat, lng, heading }));
  }, [center, driverLocations]);

  return {
    nearbyDrivers,
    nearbyDriverCount: nearbyDrivers.length,
    loading,
  };
};
