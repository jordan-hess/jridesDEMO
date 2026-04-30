import { Car, Sparkles, Crown, Clock } from "lucide-react";
import { formatCurrencyZAR, VEHICLE_PRICING, type FareEstimate, type VehicleType } from "@/lib/fare";

interface RideOptionsProps {
  selectedTier: VehicleType;
  fareEstimates: Record<VehicleType, FareEstimate>;
  nearbyDriverCount: number;
  onSelect: (tier: VehicleType) => void;
}

const tiers = [
  { id: "economy", name: "JRide", desc: "Affordable rides", icon: Car },
  { id: "comfort", name: "JRide Comfort", desc: "More room and comfort", icon: Sparkles },
  { id: "premium", name: "JRide Premium", desc: "Premium rides", icon: Crown },
] as const satisfies Array<{
  id: VehicleType;
  name: string;
  desc: string;
  icon: typeof Car;
}>;

const RideOptions = ({ selectedTier, fareEstimates, nearbyDriverCount, onSelect }: RideOptionsProps) => {
  return (
    <div className="space-y-3">
      <div>
        <h3 className="text-base font-bold text-foreground tracking-display">Choose a ride</h3>
        <p className="text-xs text-muted-foreground">
          {nearbyDriverCount} nearby driver{nearbyDriverCount === 1 ? "" : "s"} affecting live pricing
        </p>
      </div>
      <div className="space-y-2">
        {tiers.map((tier) => {
          const isSelected = selectedTier === tier.id;
          const Icon = tier.icon;
          const estimate = fareEstimates[tier.id];
          const pricing = VEHICLE_PRICING[tier.id];

          return (
            <button
              key={tier.id}
              onClick={() => onSelect(tier.id)}
              className={`w-full flex items-center gap-4 p-3 rounded-xl border transition-all ${
                isSelected
                  ? "border-foreground bg-foreground/[0.03]"
                  : "border-border hover:border-foreground/20"
              }`}
            >
              <div
                className={`h-10 w-10 rounded-lg flex items-center justify-center ${
                  isSelected ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground"
                }`}
              >
                <Icon className="w-5 h-5" />
              </div>
              <div className="flex-1 text-left">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-foreground">{tier.name}</span>
                  <span className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Clock className="w-3 h-3" />
                    {pricing.etaMinutes} min
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">{tier.desc} · {pricing.seats} seats</p>
                <p className="text-[11px] text-muted-foreground mt-1">
                  {estimate.distanceKm.toFixed(1)} km · {estimate.durationMinutes} min · surge x
                  {estimate.breakdown.surgeMultiplier.toFixed(2)}
                </p>
              </div>
              <span className="text-sm font-bold tabular-nums text-foreground">
                {formatCurrencyZAR(estimate.breakdown.total)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default RideOptions;
