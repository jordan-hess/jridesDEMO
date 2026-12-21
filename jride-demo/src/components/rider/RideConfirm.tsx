import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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

  useEffect(() => {
    setSelectedMethod(state.preferredPaymentMethod);
  }, [state.preferredPaymentMethod]);

  const selectedPayment =
    paymentMethodOptions.find((option) => option.id === state.preferredPaymentMethod) ?? paymentMethodOptions[0];
  const paymentSummary = formatPaymentSummary(state.preferredPaymentMethod);

  const handleMethodSelect = (method: PaymentMethodId) => {
    setSelectedMethod(method);
    savePreferredPaymentMethod(method);
    setPaymentDialogOpen(false);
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
                This is a demo: no real money moves. Pick the declined card to see a failed payment.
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

          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default RideConfirm;
