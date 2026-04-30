import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

interface DriverLocation {
  lat: number;
  lng: number;
  heading: number;
}

export const useDriverLocation = (rideId: string | null) => {
  const { user } = useAuth();
  const [location, setLocation] = useState<DriverLocation | null>(null);
  const isDemoUser =
    user?.app_metadata?.provider === "demo" || user?.user_metadata?.is_demo_account === true;

  useEffect(() => {
    if (!rideId || isDemoUser) {
      setLocation(null);
      return;
    }

    // Initial fetch
    const fetchLocation = async () => {
      const { data } = await supabase
        .from("driver_locations")
        .select("lat, lng, heading")
        .eq("ride_id", rideId)
        .maybeSingle();
      if (data) setLocation({ lat: data.lat as number, lng: data.lng as number, heading: (data.heading as number) ?? 0 });
    };
    fetchLocation();

    // Realtime subscription
    const channel = supabase
      .channel(`driver-location-${rideId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "driver_locations",
          filter: `ride_id=eq.${rideId}`,
        },
        (payload) => {
          const row = payload.new as Record<string, unknown>;
          if (row?.lat != null && row?.lng != null) {
            setLocation({
              lat: Number(row.lat),
              lng: Number(row.lng),
              heading: Number(row.heading ?? 0),
            });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [isDemoUser, rideId]);

  return location;
};
