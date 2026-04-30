import { useNavigate } from "react-router-dom";
import { ArrowLeft, Gift, Sparkles, Ticket } from "lucide-react";
import { motion } from "framer-motion";
import { formatCurrencyZAR } from "@/lib/fare";
import { useRiderAccount } from "@/hooks/useRiderAccount";

const Rewards = () => {
  const navigate = useNavigate();
  const { state, pointsPerRide, pointsPerFreeRide } = useRiderAccount();

  return (
    <div className="min-h-screen bg-background pb-20">
      <div className="flex items-center gap-3 px-5 pt-14 pb-4">
        <button
          onClick={() => navigate("/account")}
          className="h-10 w-10 rounded-full bg-secondary flex items-center justify-center text-foreground"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-lg font-bold text-foreground tracking-tight">Rewards</h1>
      </div>

      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mt-4 px-5 space-y-5">
        <div className="rounded-3xl bg-primary text-primary-foreground p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5" />
            <p className="text-sm font-semibold uppercase tracking-wide">JRides Rewards</p>
          </div>
          <h2 className="text-3xl font-bold tabular-nums">{state.points} pts</h2>
          <p className="text-sm text-primary-foreground/80">
            Earn {pointsPerRide} points for every completed ride. Every {pointsPerFreeRide} points unlocks one free ride.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center gap-2 text-foreground">
              <Ticket className="w-4 h-4" />
              <p className="text-sm font-semibold">Free rides</p>
            </div>
            <p className="mt-3 text-2xl font-bold tabular-nums text-foreground">{state.freeRideCredits}</p>
            <p className="mt-1 text-xs text-muted-foreground">Automatically applied on your next booking when available.</p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center gap-2 text-foreground">
              <Gift className="w-4 h-4" />
              <p className="text-sm font-semibold">Savings</p>
            </div>
            <p className="mt-3 text-2xl font-bold tabular-nums text-foreground">
              {formatCurrencyZAR(state.creditedAmountTotal)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">JRides credits the amount your free rides covered.</p>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 space-y-2">
          <p className="text-sm font-semibold text-foreground">How it works</p>
          <p className="text-sm text-muted-foreground">
            Every completed ride adds 5 points to your account. When you hit 100 points, JRides unlocks one free ride credit for you.
          </p>
          <p className="text-sm text-muted-foreground">
            The next time you book a ride, JRides uses that free ride credit automatically and your savings total increases by the amount that ride would have cost.
          </p>
        </div>

        <div className="space-y-3">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">JRides Promotions & Notifications</h3>
          {state.notifications.map((notification) => (
            <div key={notification.id} className="rounded-2xl border border-border bg-card p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-semibold text-foreground">{notification.title}</p>
                <span className="text-[11px] uppercase tracking-wide text-muted-foreground">{notification.type}</span>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">{notification.body}</p>
            </div>
          ))}
        </div>
      </motion.div>
    </div>
  );
};

export default Rewards;
