import { useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Car, Lock, Mail, Loader2, ArrowRight, User } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

type DemoAccount = {
  label: string;
  email: string;
  password: string;
  description: string;
  icon: typeof User;
};

const buildDemoAccounts = (): DemoAccount[] => {
  const sharedPassword = import.meta.env.VITE_DEMO_ACCOUNT_PASSWORD?.trim() || "password123";
  const riderEmail = import.meta.env.VITE_DEMO_RIDER_EMAIL?.trim() || "riderEmail@gmail.com";
  const riderPassword = import.meta.env.VITE_DEMO_RIDER_PASSWORD?.trim() || sharedPassword;
  const driverEmail = import.meta.env.VITE_DEMO_DRIVER_EMAIL?.trim() || "driverEmail@gmail.com";
  const driverPassword = import.meta.env.VITE_DEMO_DRIVER_PASSWORD?.trim() || sharedPassword;

  return [
    riderEmail
      ? {
          label: "Rider Demo",
          email: riderEmail,
          password: riderPassword,
          description: "Use the customer booking flow",
          icon: User,
        }
      : null,
    driverEmail
      ? {
          label: "Driver Demo",
          email: driverEmail,
          password: driverPassword,
          description: "Use the driver workflow",
          icon: Car,
        }
      : null,
  ].filter((account): account is DemoAccount => Boolean(account));
};

const Auth = () => {
  const { session, loading, signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const demoAccounts = useMemo(buildDemoAccounts, []);

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (session) return <Navigate to="/" replace />;

  const fillDemoAccount = (account: DemoAccount) => {
    setEmail(account.email);
    setPassword(account.password);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    const { error: signInError } = await signIn(email.trim(), password);
    if (signInError) {
      setError(signInError.message);
    }

    setSubmitting(false);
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
          <p className="text-sm text-muted-foreground">Sign in with a precreated demo account</p>
        </div>

        <div className="rounded-2xl border border-border bg-secondary/50 p-4 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Demo access</p>
          <p className="text-sm text-foreground">
            This demo uses login-only accounts. New signups and email-based auth are disabled in the app flow.
          </p>
          {demoAccounts.length === 0 && (
            <p className="text-xs text-muted-foreground">
              Add `VITE_DEMO_RIDER_EMAIL` and `VITE_DEMO_DRIVER_EMAIL` in your local env if you want one-tap account presets here.
            </p>
          )}
        </div>

        {demoAccounts.length > 0 && (
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Quick fill</p>
            <div className="grid gap-3">
              {demoAccounts.map((account) => {
                const Icon = account.icon;
                return (
                  <button
                    key={account.label}
                    type="button"
                    onClick={() => fillDemoAccount(account)}
                    className="w-full rounded-2xl border border-border bg-card px-4 py-3 text-left transition-colors hover:bg-secondary"
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-xl bg-secondary flex items-center justify-center text-foreground">
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground">{account.label}</p>
                        <p className="truncate text-xs text-muted-foreground">{account.email}</p>
                        <p className="text-xs text-muted-foreground">{account.description}</p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative">
            <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="email"
              placeholder="Email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full pl-10 pr-4 py-3 rounded-xl bg-secondary border border-border text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-foreground/20"
            />
          </div>

          <div className="relative">
            <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="password"
              placeholder="Password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              className="w-full pl-10 pr-4 py-3 rounded-xl bg-secondary border border-border text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-foreground/20"
            />
          </div>

          {error && (
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-sm text-destructive text-center"
            >
              {error}
            </motion.p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 rounded-xl bg-foreground text-background font-semibold text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <>
                Sign In
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>
      </motion.div>
    </div>
  );
};

export default Auth;
