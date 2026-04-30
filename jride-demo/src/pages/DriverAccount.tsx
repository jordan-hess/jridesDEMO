import { useEffect, useMemo, useState } from "react";
import { User, ChevronRight, Car, Shield, CreditCard, HelpCircle, LogOut, Bell, Star } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

const DriverAccount = () => {
  const navigate = useNavigate();
  const { user, profile, signOut } = useAuth();
  const [ratingAverage, setRatingAverage] = useState(5);
  const [ratingCount, setRatingCount] = useState(0);

  useEffect(() => {
    if (!user) return;

    const loadDriverRating = async () => {
      const { data, error } = await supabase
        .from("rides")
        .select("rating")
        .eq("driver_id", user.id)
        .eq("status", "completed")
        .not("rating", "is", null);

      if (error || !data) {
        setRatingAverage(5);
        setRatingCount(0);
        return;
      }

      const ratings = data
        .map((ride) => ride.rating)
        .filter((rating): rating is number => typeof rating === "number");

      if (ratings.length === 0) {
        setRatingAverage(5);
        setRatingCount(0);
        return;
      }

      const total = ratings.reduce((sum, rating) => sum + rating, 0);
      setRatingAverage(total / ratings.length);
      setRatingCount(ratings.length);
    };

    void loadDriverRating();
  }, [user]);

  const formattedRating = useMemo(() => ratingAverage.toFixed(2), [ratingAverage]);
  const ratingLabel = ratingCount === 1 ? "1 rating" : `${ratingCount} ratings`;

  const menuItems = [
    { icon: User, label: "Personal Info", subtitle: "Name, phone, email", path: "/edit-profile" },
    { icon: Car, label: "Vehicle Details", subtitle: "Toyota Camry · ABC 1234" },
    { icon: Shield, label: "Documents", subtitle: "License, registration" },
    { icon: CreditCard, label: "Payment Methods", subtitle: "Bank account, payout" },
    { icon: Bell, label: "Notifications", subtitle: "Push, SMS, email" },
    { icon: HelpCircle, label: "Help & Support", subtitle: "FAQ, contact us" },
  ];

  return (
    <div className="min-h-screen bg-background pb-20">
      <div className="p-6 pb-4">
        <div className="flex items-center gap-4">
          <div className="h-16 w-16 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xl font-bold overflow-hidden">
            {profile?.avatar_url ? (
              <img src={profile.avatar_url} alt="Avatar" className="h-full w-full object-cover" />
            ) : (
              (profile?.display_name || "D").slice(0, 2).toUpperCase()
            )}
          </div>
          <div className="flex-1">
            <h1 className="text-lg font-bold text-foreground tracking-display">{profile?.display_name || "Driver"}</h1>
            <p className="text-sm text-muted-foreground">Driver since Jan 2024</p>
            <div className="mt-2 inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1.5">
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
              <span className="text-sm font-semibold text-foreground">{formattedRating}</span>
              <span className="text-xs text-muted-foreground">{ratingLabel}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="px-4 mb-4">
        <button
          onClick={() => navigate("/account")}
          className="w-full p-3.5 rounded-xl bg-action/10 text-action font-semibold text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
        >
          Switch to Rider Mode
        </button>
      </div>

      <div className="px-4 space-y-1">
        {menuItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              onClick={() => item.path && navigate(item.path)}
              className="w-full flex items-center gap-3 p-3.5 rounded-xl hover:bg-secondary transition-colors text-left"
            >
              <div className="h-9 w-9 rounded-full bg-secondary flex items-center justify-center text-muted-foreground">
                <Icon className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground">{item.label}</p>
                <p className="text-xs text-muted-foreground">{item.subtitle}</p>
              </div>
              <ChevronRight className="w-4 h-4 text-muted-foreground" />
            </button>
          );
        })}
      </div>

      <div className="px-4 mt-6">
        <button onClick={signOut} className="w-full flex items-center gap-3 p-3.5 rounded-xl text-destructive hover:bg-destructive/5 transition-colors">
          <LogOut className="w-4 h-4" />
          <span className="text-sm font-medium">Sign Out</span>
        </button>
      </div>
    </div>
  );
};

export default DriverAccount;
