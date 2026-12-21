import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Check, Loader2 } from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import {
  paymentMethodOptions,
  useRiderAccount,
  type PaymentMethodId,
} from "@/hooks/useRiderAccount";

const PaymentMethods = () => {
  const navigate = useNavigate();
  const { state, savePreferredPaymentMethod } = useRiderAccount();
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethodId>(state.preferredPaymentMethod);
  const [saving, setSaving] = useState(false);

  const handleSave = () => {
    setSaving(true);
    savePreferredPaymentMethod(selectedMethod);
    toast.success("Preferred payment method updated");
    navigate("/account");
  };

  return (
    <div className="min-h-screen bg-background pb-20">
      <div className="flex items-center gap-3 px-5 pt-14 pb-4">
        <button
          onClick={() => navigate("/account")}
          className="h-10 w-10 rounded-full bg-secondary flex items-center justify-center text-foreground"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-lg font-bold text-foreground tracking-tight">Payment Methods</h1>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="mt-4 px-5 space-y-6"
      >
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-sm font-semibold text-foreground">How payment works</p>
          <p className="mt-1 text-sm text-muted-foreground">
            This is a demo, so no real money moves and you never enter card details. Pick the declined card to see what a failed payment looks like.
          </p>
        </div>

        <div className="space-y-2">
          {paymentMethodOptions.map((option) => {
            const Icon = option.icon;
            const isSelected = selectedMethod === option.id;

            return (
              <button
                key={option.id}
                type="button"
                onClick={() => setSelectedMethod(option.id)}
                className={`w-full rounded-2xl border p-4 text-left transition-colors ${
                  isSelected ? "border-foreground bg-foreground/5" : "border-border bg-card"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-secondary flex items-center justify-center text-foreground">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground">{option.label}</p>
                    <p className="text-xs text-muted-foreground">{option.subtitle}</p>
                  </div>
                  <div
                    className={`h-4 w-4 rounded-full border ${
                      isSelected ? "border-foreground bg-foreground" : "border-border bg-background"
                    }`}
                  />
                </div>
              </button>
            );
          })}
        </div>

        <button
          onClick={handleSave}
          disabled={saving}
          className="w-full py-3.5 rounded-xl bg-foreground text-background font-semibold text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-60"
        >
          {saving ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <>
              <Check className="w-4 h-4" />
              Save Payment Preference
            </>
          )}
        </button>
      </motion.div>
    </div>
  );
};

export default PaymentMethods;
