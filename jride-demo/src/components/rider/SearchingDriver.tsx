import { motion } from "framer-motion";

interface SearchingDriverProps {
  message?: string;
  statusHint?: string;
  onCancel?: () => void;
}

const SearchingDriver = ({ message, statusHint, onCancel }: SearchingDriverProps) => {
  return (
    <div className="flex flex-col items-center justify-center py-4 space-y-4">
      <div className="relative">
        <motion.div
          className="w-16 h-16 rounded-full border-2 border-action/30"
          animate={{ scale: [1, 1.5, 1], opacity: [0.6, 0, 0.6] }}
          transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
        />
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center">
            <span className="text-primary-foreground text-xs font-bold">J</span>
          </div>
        </div>
      </div>
      <div className="text-center">
        <h3 className="text-base font-bold text-foreground tracking-display">Searching for driver</h3>
        <p className="text-sm text-muted-foreground mt-1">{message ?? "This usually takes less than a minute"}</p>
      </div>
      <div className="w-full rounded-xl border border-border bg-secondary/40 p-3 text-sm text-muted-foreground">
        {statusHint ?? "Your request has been sent. This panel will update as soon as a driver accepts the trip."}
      </div>
      <div className="flex gap-1">
        {[0, 1, 2].map((i) => (
          <motion.div
            key={i}
            className="w-2 h-2 rounded-full bg-foreground"
            animate={{ opacity: [0.2, 1, 0.2] }}
            transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.3 }}
          />
        ))}
      </div>
      {onCancel && (
        <button
          onClick={onCancel}
          className="w-full py-3 rounded-xl border border-destructive text-destructive font-medium text-sm transition-all hover:bg-destructive/5 active:scale-[0.98]"
        >
          Cancel Ride
        </button>
      )}
    </div>
  );
};

export default SearchingDriver;
