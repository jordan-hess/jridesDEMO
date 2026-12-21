import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, useLocation, Navigate } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import { ActiveRideProvider } from "@/hooks/useActiveRide";
import { RiderAccountProvider } from "@/hooks/useRiderAccount";
import ProtectedRoute from "@/components/ProtectedRoute";
import DemoBanner from "@/components/DemoBanner";
import Auth from "./pages/Auth";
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

const queryClient = new QueryClient();

const AppContent = () => {
  const location = useLocation();
  const { user } = useAuth();
  const isDriverRoute = location.pathname.startsWith("/driver");

  // Until a demo is picked, only the picker is shown, with no bottom nav.
  if (!user) return (
    <Routes>
      <Route path="/auth" element={<Auth />} />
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
        <Route path="/auth" element={<Auth />} />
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
      <DemoBanner />
      <BrowserRouter>
        <AuthProvider>
          <RiderAccountProvider>
            <ActiveRideProvider>
              <AppContent />
            </ActiveRideProvider>
          </RiderAccountProvider>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
