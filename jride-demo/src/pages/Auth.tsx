import { Navigate, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, Car, Loader2, User } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import type { AppRole } from "@/data";

const HOME: Record<AppRole, string> = { rider: "/", driver: "/driver" };

const DEMOS: { persona: AppRole; label: string; description: string; icon: typeof User }[] = [
  { persona: "rider", label: "Try as rider", description: "Book a ride around Cape Town", icon: User },
  { persona: "driver", label: "Try as driver", description: "Go online and take ride requests", icon: Car },
];

const Auth = () => {
  const { user, persona, loading, signInAs } = useAuth();
  const navigate = useNavigate();

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (user && persona) return <Navigate to={HOME[persona]} replace />;

  const start = (next: AppRole) => {
    signInAs(next);
    navigate(HOME[next], { replace: true });
  };

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-sm space-y-6"
      >
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-extrabold text-foreground tracking-tight">JRides</h1>
          <p className="text-sm text-muted-foreground">A ride-hailing demo for Cape Town</p>
        </div>

        <div className="rounded-2xl border border-border bg-secondary/50 p-4 space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Demo</p>
          <p className="text-sm text-foreground">
            No real rides or payments. Everything runs on sample data in your browser, with no sign-up.
          </p>
        </div>

        <div className="grid gap-3">
          {DEMOS.map(({ persona: demo, label, description, icon: Icon }) => (
            <button
              key={demo}
              type="button"
              onClick={() => start(demo)}
              className="w-full rounded-2xl border border-border bg-card px-4 py-4 text-left transition-colors hover:bg-secondary active:scale-[0.98]"
            >
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 shrink-0 rounded-xl bg-secondary flex items-center justify-center text-foreground">
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-foreground">{label}</p>
                  <p className="text-xs text-muted-foreground">{description}</p>
                </div>
                <ArrowRight className="w-4 h-4 text-muted-foreground" />
              </div>
            </button>
          ))}
        </div>
      </motion.div>
    </div>
  );
};

export default Auth;
