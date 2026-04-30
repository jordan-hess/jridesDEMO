import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, useLocation, Navigate } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import { ActiveRideProvider } from "@/hooks/useActiveRide";
import { RiderAccountProvider } from "@/hooks/useRiderAccount";
import ProtectedRoute from "@/components/ProtectedRoute";
import Auth from "./pages/Auth";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import RiderHome from "./pages/RiderHome";
import Activity from "./pages/Activity";
import Account from "./pages/Account";
import BottomNav from "./components/rider/BottomNav";
import DriverHome from "./pages/DriverHome";
import DriverActivity from "./pages/DriverActivity";
import DriverEarnings from "./pages/DriverEarnings";
import DriverAccount from "./pages/DriverAccount";
import DriverBottomNav from "./components/driver/DriverBottomNav";
import EditProfile from "./pages/EditProfile";
import RideDetailPage from "./pages/RideDetail";
import NotFound from "./pages/NotFound";
import PaymentMethods from "./pages/PaymentMethods";
import Rewards from "./pages/Rewards";
import Safety from "./pages/Safety";
import Help from "./pages/Help";
import { isSupabaseConfigured, supabaseConfigError, supabaseUrl } from "@/integrations/supabase/client";

const queryClient = new QueryClient();

const MissingConfigScreen = () => (
  <div className="min-h-screen bg-background text-foreground">
    <div className="mx-auto flex min-h-screen max-w-2xl items-center px-6 py-12">
      <div className="w-full rounded-3xl border border-border bg-card p-8 shadow-sm">
        <p className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Setup Required
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-display">Supabase config is missing</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          The app was crashing on startup because the Supabase client was being created without the required env vars.
          It now stops safely here until the config is added.
        </p>
        <div className="mt-6 rounded-2xl bg-secondary p-4">
          <p className="font-mono text-xs text-foreground">{supabaseConfigError}</p>
        </div>
        <div className="mt-6 space-y-3 text-sm text-muted-foreground">
          <p>Add these entries to your `.env` file:</p>
          <pre className="overflow-x-auto rounded-2xl bg-secondary p-4 font-mono text-xs text-foreground">
{`VITE_SUPABASE_PROJECT_ID=rygwxreldbteoeamjkuc
VITE_SUPABASE_URL=${supabaseUrl || "https://rygwxreldbteoeamjkuc.supabase.co"}
VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key`}
          </pre>
          <p>
            The project ID was already present in the repo, so the URL can be derived. The publishable key still needs
            to come from your Supabase project settings.
          </p>
        </div>
      </div>
    </div>
  </div>
);

const AppContent = () => {
  const location = useLocation();
  const { session } = useAuth();
  const isDriverRoute = location.pathname.startsWith("/driver");

  // Don't show nav on auth page
  if (!session) return (
    <Routes>
      <Route path="/auth" element={<Auth />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="*" element={<Navigate to="/auth" replace />} />
    </Routes>
  );

  return (
    <div className="max-w-md mx-auto relative">
      <Routes>
        {/* Rider routes */}
        <Route path="/" element={<ProtectedRoute><RiderHome /></ProtectedRoute>} />
        <Route path="/activity" element={<ProtectedRoute><Activity /></ProtectedRoute>} />
        <Route path="/account" element={<ProtectedRoute><Account /></ProtectedRoute>} />
        <Route path="/account/payment-methods" element={<ProtectedRoute><PaymentMethods /></ProtectedRoute>} />
        <Route path="/account/rewards" element={<ProtectedRoute><Rewards /></ProtectedRoute>} />
        <Route path="/account/safety" element={<ProtectedRoute><Safety /></ProtectedRoute>} />
        <Route path="/account/help" element={<ProtectedRoute><Help /></ProtectedRoute>} />
        {/* Driver routes */}
        <Route path="/driver" element={<ProtectedRoute requiredRole="driver"><DriverHome /></ProtectedRoute>} />
        <Route path="/driver/activity" element={<ProtectedRoute requiredRole="driver"><DriverActivity /></ProtectedRoute>} />
        <Route path="/driver/earnings" element={<ProtectedRoute requiredRole="driver"><DriverEarnings /></ProtectedRoute>} />
        <Route path="/driver/account" element={<ProtectedRoute requiredRole="driver"><DriverAccount /></ProtectedRoute>} />
        {/* Shared */}
        <Route path="/edit-profile" element={<ProtectedRoute><EditProfile /></ProtectedRoute>} />
        <Route path="/ride/:id" element={<ProtectedRoute><RideDetailPage /></ProtectedRoute>} />
        {/* Auth & Password */}
        <Route path="/auth" element={<Navigate to="/" replace />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
      {isDriverRoute ? <DriverBottomNav /> : <BottomNav />}
    </div>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      {isSupabaseConfigured ? (
        <BrowserRouter>
          <AuthProvider>
            <RiderAccountProvider>
              <ActiveRideProvider>
                <AppContent />
              </ActiveRideProvider>
            </RiderAccountProvider>
          </AuthProvider>
        </BrowserRouter>
      ) : (
        <MissingConfigScreen />
      )}
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
