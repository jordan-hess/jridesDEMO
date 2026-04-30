import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { haversineDistanceKm, type Coordinates } from "@/lib/fare";
import { useAuth } from "@/hooks/useAuth";

interface DriverLocationRow {
  driver_id: string;
  lat: number;
  lng: number;
  heading: number | null;
  ride_id: string | null;
  updated_at: string;
}

export interface NearbyDriverLocation {
  driver_id: string;
  lat: number;
  lng: number;
  heading: number | null;
}

const DRIVER_RADIUS_KM = 30;
const DRIVER_FRESHNESS_MS = 5 * 60 * 1000;

export const useNearbyDrivers = (center: Coordinates | null) => {
  const { user } = useAuth();
  const [driverLocations, setDriverLocations] = useState<DriverLocationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const isDemoUser =
    user?.app_metadata?.provider === "demo" || user?.user_metadata?.is_demo_account === true;

  useEffect(() => {
    if (isDemoUser) {
      setDriverLocations([]);
      setLoading(false);
      return;
    }

    const refreshDriverLocations = async () => {
      const freshnessCutoff = new Date(Date.now() - DRIVER_FRESHNESS_MS).toISOString();
      const { data } = await supabase
        .from("driver_locations")
        .select("driver_id, lat, lng, heading, ride_id, updated_at")
        .gte("updated_at", freshnessCutoff);

      setDriverLocations((data as DriverLocationRow[]) ?? []);
      setLoading(false);
    };

    refreshDriverLocations();

    const channel = supabase
      .channel("nearby-driver-locations")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "driver_locations" },
        () => {
          refreshDriverLocations();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [isDemoUser]);

  const nearbyDrivers = useMemo(() => {
    if (!center) return [];

    return driverLocations.filter((driver) => {
      if (driver.ride_id) return false;

      const distanceKm = haversineDistanceKm(center, {
        lat: driver.lat,
        lng: driver.lng,
      });

      return distanceKm <= DRIVER_RADIUS_KM;
    });
  }, [center, driverLocations]);

  return {
    nearbyDrivers,
    nearbyDriverCount: nearbyDrivers.length,
    loading,
  };
};
