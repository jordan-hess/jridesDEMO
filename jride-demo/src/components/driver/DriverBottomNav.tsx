import { NavLink } from "react-router-dom";
import { Home, Clock, DollarSign, User } from "lucide-react";

const tabs = [
  { to: "/driver", icon: Home, label: "Home" },
  { to: "/driver/activity", icon: Clock, label: "Trips" },
  { to: "/driver/earnings", icon: DollarSign, label: "Earnings" },
  { to: "/driver/account", icon: User, label: "Account" },
];

const DriverBottomNav = () => {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-30 bg-card border-t border-border">
      <div className="flex items-center justify-around h-16 max-w-md mx-auto">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.to === "/driver"}
              className={({ isActive }) =>
                `flex flex-col items-center gap-1 px-3 py-2 transition-colors ${
                  isActive ? "text-foreground" : "text-muted-foreground"
                }`
              }
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-medium">{tab.label}</span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
};

export default DriverBottomNav;