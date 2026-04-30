import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Check, Loader2 } from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import {
  paymentMethodOptions,
  useRiderAccount,
  type PaymentMethodId,
  type StoredCardDetails,
} from "@/hooks/useRiderAccount";

const PaymentMethods = () => {
  const navigate = useNavigate();
  const { state, savePreferredPaymentMethod } = useRiderAccount();
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethodId>(state.preferredPaymentMethod);
  const [cardDetails, setCardDetails] = useState<StoredCardDetails>(
    state.storedCard ?? {
      cardholderName: "",
      cardNumber: "4242",
      expiryDate: "",
      cvv: "",
    }
  );
  const [saving, setSaving] = useState(false);

  const normalizedCardNumber = cardDetails.cardNumber.replace(/\D/g, "");
  const normalizedExpiryDate = cardDetails.expiryDate.replace(/\s/g, "");
  const normalizedCvv = cardDetails.cvv.replace(/\D/g, "");

  const isMastercardReady = useMemo(
    () =>
      cardDetails.cardholderName.trim().length >= 2 &&
      normalizedCardNumber.length >= 16 &&
      /^\d{2}\/\d{2}$/.test(normalizedExpiryDate) &&
      normalizedCvv.length >= 3,
    [cardDetails.cardholderName, normalizedCardNumber, normalizedCvv, normalizedExpiryDate]
  );

  const handleSave = async () => {
    if (selectedMethod === "mastercard" && !isMastercardReady) {
      toast.error("Add valid Mastercard details before saving.");
      return;
    }

    setSaving(true);
    savePreferredPaymentMethod(
      selectedMethod,
      selectedMethod === "mastercard"
        ? {
            ...cardDetails,
            cardNumber: normalizedCardNumber,
            expiryDate: normalizedExpiryDate,
            cvv: normalizedCvv,
          }
        : state.storedCard
    );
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
            Choose the payment method JRides should use by default on the home page. Save here once and your rider home prompt will update automatically.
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

        {selectedMethod === "mastercard" && (
          <div className="space-y-4 rounded-2xl border border-border bg-card p-4">
            <p className="text-sm font-semibold text-foreground">Mastercard details</p>
            <input
              value={cardDetails.cardholderName}
              onChange={(event) =>
                setCardDetails((current) => ({ ...current, cardholderName: event.target.value }))
              }
              placeholder="Cardholder name"
              className="w-full rounded-xl bg-secondary border border-border px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-foreground/20"
            />
            <input
              value={cardDetails.cardNumber}
              onChange={(event) =>
                setCardDetails((current) => ({ ...current, cardNumber: event.target.value }))
              }
              placeholder="Card number"
              inputMode="numeric"
              className="w-full rounded-xl bg-secondary border border-border px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-foreground/20"
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                value={cardDetails.expiryDate}
                onChange={(event) =>
                  setCardDetails((current) => ({ ...current, expiryDate: event.target.value }))
                }
                placeholder="MM/YY"
                className="w-full rounded-xl bg-secondary border border-border px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-foreground/20"
              />
              <input
                value={cardDetails.cvv}
                onChange={(event) =>
                  setCardDetails((current) => ({ ...current, cvv: event.target.value }))
                }
                placeholder="CVV"
                inputMode="numeric"
                className="w-full rounded-xl bg-secondary border border-border px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-foreground/20"
              />
            </div>
          </div>
        )}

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
