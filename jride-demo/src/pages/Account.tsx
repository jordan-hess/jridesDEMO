import { User, CreditCard, Shield, HelpCircle, LogOut, ChevronRight, Star, Car } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";

const menuItems = [
  { icon: User, label: "Edit Profile", desc: "Name, phone, email", path: "/edit-profile" },
  { icon: CreditCard, label: "Payment Methods", desc: "Cards, wallet", path: "/account/payment-methods" },
  { icon: Star, label: "Rewards", desc: "Points & promotions", path: "/account/rewards" },
  { icon: Shield, label: "Safety", desc: "Emergency contacts", path: "/account/safety" },
  { icon: HelpCircle, label: "Help", desc: "Support & FAQ", path: "/account/help" },
];

const Account = () => {
  const navigate = useNavigate();
  const { profile, hasDriverAccess, signOut } = useAuth();
  return (
    <div className="min-h-screen bg-background">
      <div className="px-5 pt-14 pb-6">
        <div className="flex items-center gap-4">
          <div className="h-16 w-16 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xl font-bold overflow-hidden">
            {profile?.avatar_url ? (
              <img src={profile.avatar_url} alt="Avatar" className="h-full w-full object-cover" />
            ) : (
              (profile?.display_name || "U").slice(0, 2).toUpperCase()
            )}
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-display text-foreground">{profile?.display_name || "User"}</h1>
            <p className="text-sm text-muted-foreground flex items-center gap-1">
              <Star className="w-3.5 h-3.5 fill-foreground text-foreground" />
              <span className="tabular-nums">4.92</span>
              <span>· 48 rides</span>
            </p>
          </div>
        </div>
      </div>

      {/* Switch to Driver */}
      {hasDriverAccess && (
        <div className="px-5 mt-4 mb-2">
          <button
            onClick={() => navigate("/driver/account")}
            className="w-full p-3.5 rounded-xl bg-action/10 text-action font-semibold text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
          >
            <Car className="w-4 h-4" />
            Switch to Driver Mode
          </button>
        </div>
      )}

      <div className="px-5 space-y-1">
        {menuItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              onClick={() => item.path && navigate(item.path)}
              className="w-full flex items-center gap-4 p-4 rounded-xl hover:bg-secondary transition-colors text-left"
            >
              <div className="h-10 w-10 rounded-lg bg-secondary flex items-center justify-center text-foreground">
                <Icon className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-semibold text-foreground">{item.label}</p>
                <p className="text-xs text-muted-foreground">{item.desc}</p>
              </div>
              <ChevronRight className="w-4 h-4 text-muted-foreground" />
            </button>
          );
        })}

        <div className="pt-4">
          <button onClick={signOut} className="w-full flex items-center gap-4 p-4 rounded-xl hover:bg-destructive/5 transition-colors text-left">
            <div className="h-10 w-10 rounded-lg bg-destructive/10 flex items-center justify-center text-destructive">
              <LogOut className="w-5 h-5" />
            </div>
            <span className="text-sm font-semibold text-destructive">Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default Account;
