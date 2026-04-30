import { useState } from "react";
import { Star, DollarSign } from "lucide-react";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { formatCurrencyZAR, VEHICLE_PRICING, type FareEstimate } from "@/lib/fare";
import { useRiderAccount } from "@/hooks/useRiderAccount";

interface TripSummaryProps {
  rideId: string;
  pickup: string;
  dropoff: string;
  fareEstimate: FareEstimate;
  chargedTotal?: number;
  onDone: () => void;
}

const TripSummary = ({ rideId, pickup, dropoff, fareEstimate, chargedTotal, onDone }: TripSummaryProps) => {
  const { registerCompletedRide } = useRiderAccount();
  const [rating, setRating] = useState(0);
  const [hoveredStar, setHoveredStar] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (rating === 0) {
      toast.error("Please rate your trip");
      return;
    }

    setSubmitting(true);
    const { breakdown } = fareEstimate;

    const { error } = await supabase
      .from("rides")
      .update({
        rating,
        status: "completed",
        completed_at: new Date().toISOString(),
        fare: chargedTotal ?? breakdown.total,
        distance_km: fareEstimate.distanceKm,
        duration_minutes: fareEstimate.durationMinutes,
        surge_multiplier: breakdown.surgeMultiplier,
        vehicle_type: fareEstimate.vehicleType,
        base_fare: breakdown.baseFare,
        distance_cost: breakdown.distanceCost,
        time_cost: breakdown.timeCost,
        booking_fee: breakdown.bookingFee,
      })
      .eq("id", rideId);

    if (error) {
      toast.error("Failed to submit rating");
      setSubmitting(false);
      return;
    }

    registerCompletedRide(rideId, dropoff);
    toast.success("Thanks for rating!");
    onDone();
  };

  const vehicleLabel = VEHICLE_PRICING[fareEstimate.vehicleType].label;

  return (
    <div className="space-y-5">
      <div className="text-center space-y-1">
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", stiffness: 200, damping: 15 }}
          className="mx-auto h-12 w-12 rounded-full bg-success/10 flex items-center justify-center"
        >
          <DollarSign className="w-6 h-6 text-success" />
        </motion.div>
        <h3 className="text-lg font-bold text-foreground tracking-display">Trip Complete</h3>
        <p className="text-2xl font-bold text-foreground tabular-nums">
          {formatCurrencyZAR(chargedTotal ?? fareEstimate.breakdown.total)}
        </p>
      </div>

      <div className="space-y-2">
        <div className="flex items-center gap-3 p-2.5 rounded-lg bg-secondary">
          <div className="w-2 h-2 rounded-full bg-foreground" />
          <p className="text-sm text-foreground truncate">{pickup}</p>
        </div>
        <div className="flex items-center gap-3 p-2.5 rounded-lg bg-secondary">
          <div className="w-2 h-2 rounded-full border-2 border-action bg-transparent" />
          <p className="text-sm text-foreground truncate">{dropoff}</p>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-secondary/30 p-3 text-sm">
        <div className="flex justify-between font-semibold">
          <span className="text-foreground">{vehicleLabel}</span>
          <span className="text-foreground tabular-nums">
            {formatCurrencyZAR(chargedTotal ?? fareEstimate.breakdown.total)}
          </span>
        </div>
      </div>
      <div className="rounded-xl border border-border bg-secondary/30 p-3 text-sm">
        <div className="flex justify-between">
          <span className="text-muted-foreground">Trip distance</span>
          <span className="font-medium text-foreground">{fareEstimate.distanceKm.toFixed(1)} km</span>
        </div>
        <div className="flex justify-between mt-1.5">
          <span className="text-muted-foreground">Trip duration</span>
          <span className="font-medium text-foreground">{fareEstimate.durationMinutes} min</span>
        </div>
      </div>

      <div className="text-center space-y-2">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Rate your driver</p>
        <div className="flex flex-wrap justify-center gap-2">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              onMouseEnter={() => setHoveredStar(star)}
              onMouseLeave={() => setHoveredStar(0)}
              onClick={() => setRating(star)}
              className="transition-transform hover:scale-110 active:scale-95"
            >
              <Star
                className={`h-7 w-7 transition-colors sm:h-8 sm:w-8 ${
                  star <= (hoveredStar || rating) ? "fill-warning text-warning" : "text-muted-foreground"
                }`}
              />
            </button>
          ))}
        </div>
      </div>

      <button
        onClick={handleSubmit}
        disabled={submitting}
        className="w-full py-3.5 rounded-2xl bg-foreground text-background font-bold text-sm transition-all active:scale-[0.98] disabled:opacity-50"
      >
        {submitting ? "Submitting..." : "Done"}
      </button>
    </div>
  );
};

export default TripSummary;
