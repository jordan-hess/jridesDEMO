import { useNavigate } from "react-router-dom";
import { ArrowLeft, Shield, Phone, UserRound } from "lucide-react";
import { motion } from "framer-motion";

const Safety = () => {
  const navigate = useNavigate();

  const items = [
    {
      icon: Shield,
      title: "Trusted trip sharing",
      description: "Share your trip progress with a friend or family member whenever you want extra peace of mind.",
    },
    {
      icon: Phone,
      title: "Emergency line",
      description: "Tap emergency support in a live trip to quickly call local emergency services or contact JRides.",
    },
    {
      icon: UserRound,
      title: "Driver verification",
      description: "Every driver profile includes a verified name, vehicle details, and rating before you start the trip.",
    },
  ];

  return (
    <div className="min-h-screen bg-background pb-20">
      <div className="flex items-center gap-3 px-5 pt-14 pb-4">
        <button
          onClick={() => navigate("/account")}
          className="h-10 w-10 rounded-full bg-secondary flex items-center justify-center text-foreground"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-lg font-bold text-foreground tracking-tight">Safety</h1>
      </div>

      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mt-4 px-5 space-y-4">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.title} className="rounded-2xl border border-border bg-card p-4">
              <div className="flex items-start gap-3">
                <div className="h-10 w-10 rounded-full bg-secondary flex items-center justify-center text-foreground">
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">{item.title}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{item.description}</p>
                </div>
              </div>
            </div>
          );
        })}
      </motion.div>
    </div>
  );
};

export default Safety;
