import { MapPin, Navigation, DollarSign, Clock, User } from "lucide-react";
import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { formatCurrencyZAR } from "@/lib/fare";

interface IncomingRequestProps {
  onAccept: () => void;
  onDecline: () => void;
  ride?: {
    pickup_address: string;
    dropoff_address: string;
    fare: number | null;
  } | null;
}

const IncomingRequest = ({ onAccept, onDecline, ride }: IncomingRequestProps) => {
  const [timeLeft, setTimeLeft] = useState(15);

  useEffect(() => {
    const interval = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          onDecline();
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [onDecline]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold text-warning uppercase tracking-wide">Incoming Ride</p>
          <h3 className="text-base font-bold text-foreground tracking-display mt-0.5">New Rider</h3>
        </div>
        <div className="relative h-12 w-12">
          <svg className="h-12 w-12 -rotate-90" viewBox="0 0 48 48">
            <circle cx="24" cy="24" r="20" fill="none" stroke="hsl(var(--muted))" strokeWidth="3" />
            <motion.circle
              cx="24" cy="24" r="20"
              fill="none"
              stroke="hsl(var(--warning))"
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray={125.6}
              initial={{ strokeDashoffset: 0 }}
              animate={{ strokeDashoffset: 125.6 }}
              transition={{ duration: 15, ease: "linear" }}
            />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center text-sm font-bold text-foreground tabular-nums">
            {timeLeft}
          </span>
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center gap-3 p-2.5 rounded-lg bg-secondary">
          <div className="w-2 h-2 rounded-full bg-foreground" />
          <div className="flex-1">
            <p className="text-xs text-muted-foreground">Pickup</p>
            <p className="text-sm font-medium text-foreground">{ride?.pickup_address ?? "456 Oak Avenue"}</p>
          </div>
        </div>
        <div className="flex items-center gap-3 p-2.5 rounded-lg bg-secondary">
          <div className="w-2 h-2 rounded-full border-2 border-action bg-transparent" />
          <div className="flex-1">
            <p className="text-xs text-muted-foreground">Drop-off</p>
            <p className="text-sm font-medium text-foreground">{ride?.dropoff_address ?? "Airport Terminal 1"}</p>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-1.5 text-sm">
          <DollarSign className="w-4 h-4 text-success" />
          <span className="font-bold text-foreground tabular-nums">
            {formatCurrencyZAR(ride?.fare ?? 18.5)}
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <Clock className="w-3.5 h-3.5" />
          <span className="tabular-nums">~22 min</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <button
          onClick={onDecline}
          className="py-3 rounded-xl border border-destructive text-destructive font-semibold text-sm transition-all hover:bg-destructive/5 active:scale-[0.98]"
        >
          Decline
        </button>
        <button
          onClick={onAccept}
          className="py-3 rounded-xl bg-success text-success-foreground font-semibold text-sm transition-all active:scale-[0.98]"
        >
          Accept
        </button>
      </div>
    </div>
  );
};

export default IncomingRequest;
