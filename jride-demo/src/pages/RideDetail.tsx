import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Clock, Navigation, Star, DollarSign } from "lucide-react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { formatCurrencyZAR } from "@/lib/fare";

interface RideDetail {
  completed_at: string | null;
  created_at: string;
  distance_km: number | null;
  driver_id: string | null;
  dropoff_address: string;
  duration_minutes: number | null;
  failure_reason: string | null;
  fare: number | null;
  id: string;
  pickup_address: string;
  rider_id: string;
  rating: number | null;
  status: string;
}

interface DriverProfile {
  display_name: string | null;
  avatar_url: string | null;
}

const statusColors: Record<string, string> = {
  cancelled: "bg-destructive/10 text-destructive",
  completed: "bg-green-500/10 text-green-600",
  declined: "bg-destructive/10 text-destructive",
  in_progress: "bg-blue-500/10 text-blue-600",
  requested: "bg-yellow-500/10 text-yellow-600",
};

const RideDetailPage = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [ride, setRide] = useState<RideDetail | null>(null);
  const [driver, setDriver] = useState<DriverProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;

    const fetchRide = async () => {
      const { data } = await supabase.from("rides").select("*").eq("id", id).single();
      if (data) {
        setRide(data as RideDetail);
        if (data.driver_id) {
          const { data: profile } = await supabase
            .from("profiles")
            .select("display_name, avatar_url")
            .eq("user_id", data.driver_id)
            .single();

          if (profile) setDriver(profile);
        }
      }
      setLoading(false);
    };

    void fetchRide();
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background p-5 pt-14 space-y-4">
        <div className="h-8 w-32 bg-muted animate-pulse rounded-lg" />
        <div className="h-48 bg-muted animate-pulse rounded-2xl" />
        <div className="h-32 bg-muted animate-pulse rounded-2xl" />
      </div>
    );
  }

  if (!ride) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-4">
        <p className="text-muted-foreground">Ride not found</p>
        <Button variant="outline" onClick={() => navigate(-1)}>
          Go back
        </Button>
      </div>
    );
  }

  const statusLabel =
    (ride.status === "cancelled" || ride.status === "declined") && ride.failure_reason
      ? "Failed"
      : ride.status.charAt(0).toUpperCase() + ride.status.slice(1).replace("_", " ");
  const statusClass = statusColors[ride.status] ?? "bg-muted text-muted-foreground";

  return (
    <div className="min-h-screen bg-background pb-24">
      <div className="px-5 pt-14 pb-4 flex items-center gap-3">
        <button
          onClick={() => navigate(-1)}
          className="h-9 w-9 rounded-full bg-secondary flex items-center justify-center text-foreground hover:bg-accent transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-lg font-bold tracking-display text-foreground">Ride Details</h1>
      </div>

      <div className="px-5 space-y-4">
        <div className="flex items-center justify-between">
          <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${statusClass}`}>{statusLabel}</span>
          <p className="text-xs text-muted-foreground">{format(new Date(ride.created_at), "MMM d, yyyy · h:mm a")}</p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
          <div className="flex items-start gap-3">
            <div className="flex flex-col items-center gap-0.5 pt-1">
              <div className="w-2.5 h-2.5 rounded-full bg-foreground" />
              <div className="w-px h-8 bg-border" />
              <div className="w-2.5 h-2.5 rounded-full border-2 border-primary bg-transparent" />
            </div>
            <div className="flex-1 space-y-4">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Pickup</p>
                <p className="text-sm font-medium text-foreground">{ride.pickup_address}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Dropoff</p>
                <p className="text-sm font-medium text-foreground">{ride.dropoff_address}</p>
              </div>
            </div>
          </div>
        </div>

        {ride.failure_reason && (
          <div className="rounded-2xl border border-destructive/20 bg-destructive/5 p-4">
            <p className="text-[10px] uppercase tracking-wider text-destructive font-medium mb-2">Failure Reason</p>
            <p className="text-sm text-foreground">{ride.failure_reason}</p>
          </div>
        )}

        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-xl border border-border bg-card p-3 text-center">
            <DollarSign className="w-4 h-4 mx-auto text-muted-foreground mb-1" />
            <p className="text-lg font-bold tabular-nums text-foreground">
              {ride.fare != null ? formatCurrencyZAR(ride.fare) : "-"}
            </p>
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Fare</p>
          </div>
          <div className="rounded-xl border border-border bg-card p-3 text-center">
            <Clock className="w-4 h-4 mx-auto text-muted-foreground mb-1" />
            <p className="text-lg font-bold tabular-nums text-foreground">{ride.duration_minutes ?? "-"}</p>
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Min</p>
          </div>
          <div className="rounded-xl border border-border bg-card p-3 text-center">
            <Navigation className="w-4 h-4 mx-auto text-muted-foreground mb-1" />
            <p className="text-lg font-bold tabular-nums text-foreground">
              {ride.distance_km != null ? `${Number(ride.distance_km).toFixed(1)}` : "-"}
            </p>
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Km</p>
          </div>
        </div>

        {ride.driver_id && (
          <div className="rounded-2xl border border-border bg-card p-4">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-3">Driver</p>
            <div className="flex items-center gap-3">
              {driver?.avatar_url ? (
                <img src={driver.avatar_url} alt="" className="w-10 h-10 rounded-full object-cover" />
              ) : (
                <div className="w-10 h-10 rounded-full bg-secondary flex items-center justify-center text-foreground font-semibold text-sm">
                  {(driver?.display_name ?? "D").charAt(0).toUpperCase()}
                </div>
              )}
              <p className="text-sm font-medium text-foreground">{driver?.display_name ?? "Your driver"}</p>
            </div>
          </div>
        )}

        {ride.rating && (
          <div className="rounded-2xl border border-border bg-card p-4">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-3">Your Rating</p>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((s) => (
                <Star
                  key={s}
                  className={`w-6 h-6 ${s <= ride.rating ? "fill-yellow-400 text-yellow-400" : "text-muted"}`}
                />
              ))}
              <span className="ml-2 text-sm font-semibold text-foreground">{ride.rating}/5</span>
            </div>
          </div>
        )}

        {ride.completed_at && (
          <p className="text-xs text-muted-foreground text-center">
            Completed {format(new Date(ride.completed_at), "MMM d, yyyy · h:mm a")}
          </p>
        )}
      </div>
    </div>
  );
};

export default RideDetailPage;
