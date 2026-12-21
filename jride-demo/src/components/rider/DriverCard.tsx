import { Phone, MessageSquare, Star, Clock } from "lucide-react";
import { useEffect, useState } from "react";
import type { MatchedDriver } from "@/hooks/useActiveRide";
import { haversineDistanceKm, type Coordinates } from "@/lib/fare";

interface DriverLocation {
  lat: number;
  lng: number;
  heading: number;
}

interface DriverCardProps {
  onCancel: () => void;
  driverLocation?: DriverLocation | null;
  driver?: MatchedDriver;
  /** Where the driver is heading now: the pickup, then the drop-off. */
  target?: Coordinates | null;
  destinationLabel?: string;
  tripPhase?: "pickup" | "arrived" | "destination";
}

const CITY_SPEED_KMH = 30;

/** Seconds for the driver to reach the target at city speed. */
const estimateEta = (loc: DriverLocation | null | undefined, target: Coordinates | null | undefined): number => {
  if (!loc || !target) return 120;
  const hours = haversineDistanceKm(loc, target) / CITY_SPEED_KMH;
  return Math.max(10, Math.round(hours * 3600));
};

const formatEta = (seconds: number): string => {
  if (seconds >= 60) {
    const mins = Math.ceil(seconds / 60);
    return `${mins} min${mins !== 1 ? "s" : ""}`;
  }
  return `${seconds}s`;
};

const DriverCard = ({
  onCancel,
  driverLocation,
  driver,
  target,
  destinationLabel,
  tripPhase = "pickup",
}: DriverCardProps) => {
  const driverName = driver?.name ?? "Your driver";
  const [etaSeconds, setEtaSeconds] = useState(() => estimateEta(driverLocation, target));

  useEffect(() => {
    setEtaSeconds(estimateEta(driverLocation, target));
  }, [driverLocation, target]);

  useEffect(() => {
    if (etaSeconds <= 0) return;
    const timer = setInterval(() => {
      setEtaSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [etaSeconds]);

  const etaText =
    tripPhase === "arrived"
      ? "Driver has arrived at your pickup"
      : tripPhase === "destination"
      ? etaSeconds <= 0
        ? "Arriving at destination"
        : `Arriving at destination in ${formatEta(etaSeconds)}`
      : etaSeconds <= 0
      ? "Arriving now"
      : `Driver is ${formatEta(etaSeconds)} away`;

  const phaseTitle =
    tripPhase === "arrived"
      ? "Starting your trip"
      : tripPhase === "destination"
      ? destinationLabel || "Heading to your destination"
      : driverName;

  const phaseSubtitle =
    tripPhase === "arrived"
      ? "Please hop in while we switch to the destination route."
      : tripPhase === "destination"
      ? "We are on the way to your selected drop-off."
      : driverName;

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-action" />
            <p className="text-xs font-semibold text-action tabular-nums">{etaText}</p>
          </div>
          <h3 className="mt-0.5 break-words text-base font-bold text-foreground tracking-display">{phaseTitle}</h3>
          {tripPhase !== "pickup" && (
            <p className="text-xs text-muted-foreground mt-0.5">{phaseSubtitle}</p>
          )}
        </div>
        <div className="shrink-0 flex items-center gap-1 text-sm text-foreground font-medium tabular-nums">
          <Star className="w-4 h-4 fill-foreground" />
          {driver ? driver.rating.toFixed(2) : "–"}
        </div>
      </div>

      <div className="h-1 rounded-full bg-muted overflow-hidden">
        <div
          className="h-full bg-action rounded-full transition-all duration-1000 ease-linear"
          style={{ width: `${Math.max(0, 100 - (etaSeconds / 300) * 100)}%` }}
        />
      </div>

      <div className="flex items-center gap-3 rounded-xl bg-secondary border border-border p-3">
        <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center text-foreground font-bold text-sm">
          {driver?.initials ?? "–"}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-foreground">{driver?.vehicle ?? "Finding your car"}</p>
          <p className="text-xs text-muted-foreground tabular-nums">{driver?.plate ?? ""}</p>
        </div>
        <div className="shrink-0 flex gap-2">
          <button className="h-9 w-9 rounded-full bg-primary text-primary-foreground flex items-center justify-center">
            <Phone className="w-4 h-4" />
          </button>
          <button className="h-9 w-9 rounded-full border border-border text-foreground flex items-center justify-center">
            <MessageSquare className="w-4 h-4" />
          </button>
        </div>
      </div>

      {tripPhase !== "destination" && (
        <button
          onClick={onCancel}
          className="w-full py-3 rounded-xl border border-destructive text-destructive font-medium text-sm transition-all hover:bg-destructive/5 active:scale-[0.98]"
        >
          Cancel Ride
        </button>
      )}
    </div>
  );
};

export default DriverCard;
