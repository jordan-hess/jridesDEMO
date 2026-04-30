import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Clock, MapPin, ChevronRight, Car } from "lucide-react";
import { format } from "date-fns";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { formatCurrencyZAR } from "@/lib/fare";

interface Ride {
  base_fare: number | null;
  booking_fee: number | null;
  created_at: string;
  distance_cost: number | null;
  distance_km: number | null;
  driver_id: string | null;
  dropoff_address: string;
  duration_minutes: number | null;
  failure_reason: string | null;
  fare: number | null;
  id: string;
  pickup_address: string;
  status: string;
  surge_multiplier: number | null;
  time_cost: number | null;
  vehicle_type: string | null;
}

interface DriverProfile {
  avatar_url: string | null;
  display_name: string | null;
  user_id: string;
}

const RIDES_PER_PAGE = 5;

const getRideStatusLabel = (ride: Pick<Ride, "status" | "failure_reason">) => {
  if ((ride.status === "cancelled" || ride.status === "declined") && ride.failure_reason) {
    return "Failed";
  }

  return ride.status.charAt(0).toUpperCase() + ride.status.slice(1).replace("_", " ");
};

const Activity = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [rides, setRides] = useState<Ride[]>([]);
  const [driverProfiles, setDriverProfiles] = useState<Record<string, DriverProfile>>({});
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    if (!user) return;

    const fetchRides = async () => {
      const { data } = await supabase
        .from("rides")
        .select(
          "id, pickup_address, dropoff_address, fare, status, created_at, driver_id, vehicle_type, distance_km, duration_minutes, base_fare, booking_fee, distance_cost, time_cost, surge_multiplier, failure_reason"
        )
        .eq("rider_id", user.id)
        .order("created_at", { ascending: false });

      const ridesData = (data as Ride[]) ?? [];
      setRides(ridesData);

      const driverIds = [...new Set(ridesData.map((ride) => ride.driver_id).filter(Boolean))] as string[];
      if (driverIds.length > 0) {
        const { data: profiles } = await supabase
          .from("profiles")
          .select("user_id, display_name, avatar_url")
          .in("user_id", driverIds);

        const profileMap = ((profiles as DriverProfile[]) ?? []).reduce<Record<string, DriverProfile>>((acc, profile) => {
          acc[profile.user_id] = profile;
          return acc;
        }, {});

        setDriverProfiles(profileMap);
      } else {
        setDriverProfiles({});
      }

      setLoading(false);
    };

    void fetchRides();

    const channel = supabase
      .channel(`rider-activity-${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "rides",
          filter: `rider_id=eq.${user.id}`,
        },
        () => {
          void fetchRides();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  const formatDate = (iso: string) => {
    const d = new Date(iso);
    const now = new Date();
    if (d.toDateString() === now.toDateString()) return `Today, ${format(d, "h:mm a")}`;
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    if (d.toDateString() === yesterday.toDateString()) return `Yesterday, ${format(d, "h:mm a")}`;
    return format(d, "MMM d, h:mm a");
  };

  const rideCards = useMemo(
    () =>
      rides.map((ride) => ({
        ...ride,
        driver: ride.driver_id ? driverProfiles[ride.driver_id] : null,
      })),
    [driverProfiles, rides]
  );

  const totalPages = Math.max(1, Math.ceil(rideCards.length / RIDES_PER_PAGE));

  const paginatedRideCards = useMemo(() => {
    const startIndex = (currentPage - 1) * RIDES_PER_PAGE;
    return rideCards.slice(startIndex, startIndex + RIDES_PER_PAGE);
  }, [currentPage, rideCards]);

  useEffect(() => {
    setCurrentPage((page) => Math.min(page, totalPages));
  }, [totalPages]);

  useEffect(() => {
    if (currentPage > 1) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [currentPage]);

  return (
    <div className="min-h-screen bg-background pb-28">
      <div className="px-5 pt-14 pb-6">
        <h1 className="text-2xl font-bold tracking-display text-foreground">Activity</h1>
      </div>
      <div className="px-5 space-y-2">
        {loading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-20 rounded-xl bg-muted animate-pulse" />
            ))}
          </div>
        ) : rideCards.length === 0 ? (
          <div className="text-center py-16">
            <MapPin className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">No rides yet</p>
          </div>
        ) : (
          <>
            <div className="space-y-2">
              {paginatedRideCards.map((ride) => (
                <button
                  key={ride.id}
                  onClick={() => navigate(`/ride/${ride.id}`)}
                  className="w-full flex items-center gap-4 p-4 rounded-xl border border-border hover:border-foreground/20 transition-colors text-left"
                >
                  <div className="h-10 w-10 rounded-lg bg-secondary flex items-center justify-center text-foreground">
                    <MapPin className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">{ride.dropoff_address}</p>
                    <p className="text-xs text-muted-foreground mt-0.5 truncate">From {ride.pickup_address}</p>
                    <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                      <Clock className="w-3 h-3" />
                      {formatDate(ride.created_at)}
                    </p>
                    <div className="mt-1 flex items-center gap-2 text-[11px] text-muted-foreground">
                      <Car className="w-3 h-3" />
                      <span>{ride.vehicle_type ?? "Ride"}</span>
                      {ride.driver?.display_name && <span>· Driver {ride.driver.display_name}</span>}
                    </div>
                    {(ride.distance_km != null || ride.duration_minutes != null) && (
                      <div className="mt-1 text-[11px] text-muted-foreground">
                        {ride.distance_km != null ? `${ride.distance_km.toFixed(1)} km` : "--"}
                        {" · "}
                        {ride.duration_minutes != null ? `${ride.duration_minutes} min` : "--"}
                      </div>
                    )}
                    {ride.failure_reason && (
                      <p className="mt-1 text-[11px] text-destructive">{ride.failure_reason}</p>
                    )}
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold tabular-nums text-foreground">
                      {ride.fare != null ? formatCurrencyZAR(ride.fare) : "--"}
                    </p>
                    <p className={`text-xs ${ride.failure_reason || ride.status === "cancelled" ? "text-destructive" : "text-muted-foreground"}`}>
                      {getRideStatusLabel(ride)}
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-muted-foreground" />
                </button>
              ))}
            </div>
            {totalPages > 1 && (
              <div className="mt-5 flex items-center justify-between rounded-2xl border border-border bg-card px-4 py-3">
                <button
                  type="button"
                  onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                  disabled={currentPage === 1}
                  className="rounded-xl border border-border px-4 py-2 text-sm font-medium text-foreground disabled:opacity-40"
                >
                  Previous
                </button>
                <div className="text-center">
                  <p className="text-sm font-semibold text-foreground">
                    Page {currentPage} of {totalPages}
                  </p>
                  <p className="text-xs text-muted-foreground">5 trips per page</p>
                </div>
                <button
                  type="button"
                  onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
                  disabled={currentPage === totalPages}
                  className="rounded-xl bg-foreground px-4 py-2 text-sm font-semibold text-background disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default Activity;
