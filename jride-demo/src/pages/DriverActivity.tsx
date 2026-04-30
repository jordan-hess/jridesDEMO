import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Clock, Navigation, Star } from "lucide-react";
import { format } from "date-fns";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { formatCurrencyZAR } from "@/lib/fare";

interface Trip {
  id: string;
  pickup_address: string;
  dropoff_address: string;
  fare: number | null;
  status: string;
  created_at: string;
  duration_minutes: number | null;
  distance_km: number | null;
  rating: number | null;
}

const DriverActivity = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [trips, setTrips] = useState<Trip[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const fetchTrips = async () => {
      const { data } = await supabase
        .from("rides")
        .select("id, pickup_address, dropoff_address, fare, status, created_at, duration_minutes, distance_km, rating")
        .eq("driver_id", user.id)
        .order("created_at", { ascending: false });
      setTrips((data as Trip[]) ?? []);
      setLoading(false);
    };
    fetchTrips();
  }, [user]);

  const formatDate = (iso: string) => {
    const d = new Date(iso);
    const now = new Date();
    if (d.toDateString() === now.toDateString()) return `Today · ${format(d, "h:mm a")}`;
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    if (d.toDateString() === yesterday.toDateString()) return `Yesterday · ${format(d, "h:mm a")}`;
    return format(d, "MMM d · h:mm a");
  };

  return (
    <div className="min-h-screen bg-background pb-20">
      <div className="p-4 pt-6">
        <h1 className="text-lg font-bold text-foreground tracking-display">Trip History</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Your completed rides</p>
      </div>

      <div className="px-4 space-y-3">
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-32 rounded-2xl bg-muted animate-pulse" />
            ))}
          </div>
        ) : trips.length === 0 ? (
          <div className="text-center py-16">
            <Navigation className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">No trips yet</p>
          </div>
        ) : (
          trips.map((trip) => (
            <button
              key={trip.id}
              onClick={() => navigate(`/ride/${trip.id}`)}
              className="w-full text-left p-4 rounded-2xl bg-card border border-border space-y-3 hover:border-foreground/20 transition-colors"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs text-muted-foreground">{formatDate(trip.created_at)}</p>
                <div className="text-right">
                  <p className="text-sm font-bold text-foreground tabular-nums">
                    {trip.fare != null ? formatCurrencyZAR(trip.fare) : "—"}
                  </p>
                  {trip.rating && (
                    <div className="flex items-center gap-0.5 justify-end">
                      <Star className="w-3 h-3 fill-foreground text-foreground" />
                      <span className="text-xs text-muted-foreground">{trip.rating}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-foreground" />
                  <p className="text-xs text-foreground">{trip.pickup_address}</p>
                </div>
                <div className="ml-[2.5px] w-px h-3 bg-border" />
                <div className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full border border-action bg-transparent" />
                  <p className="text-xs text-foreground">{trip.dropoff_address}</p>
                </div>
              </div>

              {(trip.duration_minutes || trip.distance_km) && (
                <div className="flex items-center gap-4 pt-1 border-t border-border">
                  {trip.duration_minutes && (
                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {trip.duration_minutes} min
                    </span>
                  )}
                  {trip.distance_km && (
                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                      <Navigation className="w-3 h-3" /> {Number(trip.distance_km).toFixed(1)} km
                    </span>
                  )}
                </div>
              )}
            </button>
          ))
        )}
      </div>
    </div>
  );
};

export default DriverActivity;
