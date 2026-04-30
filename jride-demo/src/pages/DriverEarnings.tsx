import { DollarSign, Clock, Car, ChevronRight, ArrowUpRight } from "lucide-react";
import { formatCurrencyZAR } from "@/lib/fare";

const weeklyData = [
  { day: "Mon", amount: 42 },
  { day: "Tue", amount: 68 },
  { day: "Wed", amount: 55 },
  { day: "Thu", amount: 89 },
  { day: "Fri", amount: 120 },
  { day: "Sat", amount: 95 },
  { day: "Sun", amount: 35 },
];

const recentPayouts = [
  { id: 1, date: "Mar 14", amount: 245.8, trips: 18, status: "completed" },
  { id: 2, date: "Mar 7", amount: 312.5, trips: 22, status: "completed" },
  { id: 3, date: "Feb 28", amount: 198.2, trips: 14, status: "completed" },
];

const maxAmount = Math.max(...weeklyData.map((d) => d.amount));

const DriverEarnings = () => {
  return (
    <div className="min-h-screen bg-background pb-20">
      <div className="bg-primary text-primary-foreground p-6 pb-8 rounded-b-3xl">
        <h1 className="text-lg font-bold tracking-display">Earnings</h1>
        <div className="mt-4">
          <p className="text-xs text-primary-foreground/60 uppercase tracking-wide font-medium">This Week</p>
          <div className="flex items-end gap-2 mt-1">
            <span className="text-4xl font-extrabold tabular-nums tracking-tight">{formatCurrencyZAR(504)}</span>
            <span className="text-sm font-medium text-success mb-1 flex items-center gap-0.5">
              <ArrowUpRight className="w-3.5 h-3.5" />
              12%
            </span>
          </div>
        </div>
      </div>

      <div className="p-4 space-y-6">
        <div className="grid grid-cols-3 gap-3">
          <StatCard icon={<Car className="w-4 h-4" />} value="32" label="Trips" />
          <StatCard icon={<Clock className="w-4 h-4" />} value="28h" label="Online" />
          <StatCard icon={<DollarSign className="w-4 h-4" />} value={formatCurrencyZAR(15.75)} label="Avg/Trip" />
        </div>

        <div className="p-4 rounded-2xl bg-card border border-border">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-foreground">Weekly Breakdown</h3>
            <button className="text-xs text-action font-medium flex items-center gap-0.5">
              Details <ChevronRight className="w-3 h-3" />
            </button>
          </div>
          <div className="flex items-end justify-between gap-2 h-32">
            {weeklyData.map((d) => (
              <div key={d.day} className="flex-1 flex flex-col items-center gap-1.5">
                <div className="w-full relative" style={{ height: "100px" }}>
                  <div
                    className="absolute bottom-0 w-full rounded-md bg-action/15 transition-all"
                    style={{ height: `${(d.amount / maxAmount) * 100}%` }}
                  >
                    <div className="absolute bottom-0 w-full rounded-md bg-action" style={{ height: "60%" }} />
                  </div>
                </div>
                <span className="text-[10px] font-medium text-muted-foreground">{d.day}</span>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h3 className="text-sm font-bold text-foreground mb-3">Recent Payouts</h3>
          <div className="space-y-2">
            {recentPayouts.map((payout) => (
              <div
                key={payout.id}
                className="flex items-center justify-between p-3.5 rounded-xl bg-card border border-border"
              >
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-full bg-success/10 flex items-center justify-center">
                    <DollarSign className="w-4 h-4 text-success" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">Week of {payout.date}</p>
                    <p className="text-xs text-muted-foreground">{payout.trips} trips completed</p>
                  </div>
                </div>
                <span className="text-sm font-bold text-foreground tabular-nums">{formatCurrencyZAR(payout.amount)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

const StatCard = ({ icon, value, label }: { icon: React.ReactNode; value: string; label: string }) => (
  <div className="p-3 rounded-xl bg-card border border-border text-center space-y-1">
    <div className="flex items-center justify-center text-muted-foreground">{icon}</div>
    <p className="text-lg font-bold text-foreground tabular-nums">{value}</p>
    <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wide">{label}</p>
  </div>
);

export default DriverEarnings;
