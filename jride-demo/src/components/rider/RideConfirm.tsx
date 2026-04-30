import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { formatCurrencyZAR, VEHICLE_PRICING, type FareEstimate, type VehicleType } from "@/lib/fare";
import {
  formatPaymentSummary,
  paymentMethodOptions,
  useRiderAccount,
  type PaymentMethodId,
} from "@/hooks/useRiderAccount";

interface RideConfirmProps {
  tier: VehicleType;
  dropoff: string;
  fareEstimate: FareEstimate;
  chargedTotal?: number;
  onRequest: () => void;
}

const RideConfirm = ({ tier, dropoff, fareEstimate, chargedTotal, onRequest }: RideConfirmProps) => {
  const pricing = VEHICLE_PRICING[tier];
  const { state, savePreferredPaymentMethod } = useRiderAccount();
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethodId>(state.preferredPaymentMethod);
  const [cardholderName, setCardholderName] = useState(state.storedCard?.cardholderName ?? "");
  const [cardNumber, setCardNumber] = useState(state.storedCard?.cardNumber ?? "4242");
  const [expiryDate, setExpiryDate] = useState(state.storedCard?.expiryDate ?? "");
  const [cvv, setCvv] = useState(state.storedCard?.cvv ?? "");

  useEffect(() => {
    setSelectedMethod(state.preferredPaymentMethod);
    setCardholderName(state.storedCard?.cardholderName ?? "");
    setCardNumber(state.storedCard?.cardNumber ?? "4242");
    setExpiryDate(state.storedCard?.expiryDate ?? "");
    setCvv(state.storedCard?.cvv ?? "");
  }, [state.preferredPaymentMethod, state.storedCard]);

  const normalizedCardNumber = cardNumber.replace(/\D/g, "");
  const normalizedExpiryDate = expiryDate.replace(/\s/g, "");
  const normalizedCvv = cvv.replace(/\D/g, "");
  const isMastercardReady =
    cardholderName.trim().length >= 2 &&
    normalizedCardNumber.length >= 16 &&
    /^\d{2}\/\d{2}$/.test(normalizedExpiryDate) &&
    normalizedCvv.length >= 3;

  const selectedPayment =
    paymentMethodOptions.find((option) => option.id === state.preferredPaymentMethod) ?? paymentMethodOptions[0];

  const paymentSummary = useMemo(
    () => formatPaymentSummary(state.preferredPaymentMethod, state.storedCard),
    [state.preferredPaymentMethod, state.storedCard]
  );

  const handleMastercardSave = () => {
    if (!isMastercardReady) return;

    savePreferredPaymentMethod("mastercard", {
      cardholderName,
      cardNumber: normalizedCardNumber,
      expiryDate: normalizedExpiryDate,
      cvv: normalizedCvv,
    });
    setPaymentDialogOpen(false);
  };

  const handleMethodSelect = (method: PaymentMethodId) => {
    setSelectedMethod(method);

    if (method !== "mastercard") {
      savePreferredPaymentMethod(method);
      setPaymentDialogOpen(false);
    }
  };

  const payableTotal = chargedTotal ?? fareEstimate.breakdown.total;

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-bold text-foreground tracking-display">{pricing.label}</h3>
          <p className="mt-0.5 text-xs text-muted-foreground break-words sm:truncate sm:max-w-[220px]">To {dropoff}</p>
        </div>
        <span className="shrink-0 text-lg font-bold tabular-nums text-foreground">
          {formatCurrencyZAR(payableTotal)}
        </span>
      </div>

      <div className="rounded-xl border border-border bg-secondary/40 p-3 space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Upfront Fare</p>
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Total trip cost</span>
          <span className="tabular-nums font-semibold text-foreground">
            {formatCurrencyZAR(payableTotal)}
          </span>
        </div>
        {state.freeRideCredits > 0 && payableTotal === 0 && (
          <p className="text-xs text-success">
            JRides rewards is covering this trip with your free ride credit.
          </p>
        )}
      </div>

      <div className="rounded-xl border border-border bg-card p-3">
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Trip estimate</span>
          <span className="font-medium text-foreground">
            {fareEstimate.distanceKm.toFixed(1)} km · {fareEstimate.durationMinutes} min
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setPaymentDialogOpen(true)}
        className="w-full flex items-center gap-3 p-3 rounded-xl border border-border hover:border-foreground/20 transition-colors"
      >
        <selectedPayment.icon className="w-5 h-5 text-foreground" />
        <span className="text-sm font-medium text-foreground flex-1 text-left">{paymentSummary}</span>
        <span className="text-xs text-muted-foreground">Change</span>
      </button>

      <button
        type="button"
        onClick={onRequest}
        className="w-full py-4 rounded-xl bg-primary text-primary-foreground font-bold text-base tracking-display transition-all active:scale-[0.98] hover:opacity-90"
      >
        Request {pricing.label}
      </button>

      <Dialog open={paymentDialogOpen} onOpenChange={setPaymentDialogOpen}>
        <DialogContent className="max-h-[calc(100dvh-1.5rem)] w-[calc(100vw-1.5rem)] max-w-md overflow-y-auto rounded-3xl border-border p-0">
          <div className="p-6 space-y-5">
            <DialogHeader className="space-y-2 text-left">
              <DialogTitle className="text-xl font-bold tracking-display">Choose payment method</DialogTitle>
              <DialogDescription>
                Change your preferred payment method here or save a new default from Account → Payment Methods.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-2">
              {paymentMethodOptions.map((option) => {
                const Icon = option.icon;
                const isSelected = selectedMethod === option.id;

                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => handleMethodSelect(option.id)}
                    className={`w-full rounded-2xl border p-4 text-left transition-colors ${
                      isSelected
                        ? "border-foreground bg-foreground/5"
                        : "border-border bg-card hover:border-foreground/20"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-full bg-secondary flex items-center justify-center">
                        <Icon className="w-5 h-5 text-foreground" />
                      </div>
                      <div className="flex-1">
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
              <div className="space-y-3 rounded-2xl border border-border bg-secondary/30 p-4">
                <p className="text-sm font-semibold text-foreground">Mastercard details</p>
                <Input
                  value={cardholderName}
                  onChange={(event) => setCardholderName(event.target.value)}
                  placeholder="Cardholder name"
                />
                <Input
                  value={cardNumber}
                  onChange={(event) => setCardNumber(event.target.value)}
                  placeholder="Card number"
                  inputMode="numeric"
                />
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Input
                    value={expiryDate}
                    onChange={(event) => setExpiryDate(event.target.value)}
                    placeholder="MM/YY"
                  />
                  <Input
                    value={cvv}
                    onChange={(event) => setCvv(event.target.value)}
                    placeholder="CVV"
                    inputMode="numeric"
                  />
                </div>
                <Button
                  type="button"
                  className="w-full rounded-xl"
                  onClick={handleMastercardSave}
                  disabled={!isMastercardReady}
                >
                  Apply Mastercard
                </Button>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default RideConfirm;
