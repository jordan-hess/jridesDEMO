import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Check, Headset, Loader2 } from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { useRiderAccount } from "@/hooks/useRiderAccount";

const faqs = [
  {
    question: "How do I request a ride?",
    answer: "Open the home page, choose your destination, confirm the fare, and request your ride.",
  },
  {
    question: "How do free rides work?",
    answer: "Every completed ride adds 5 points. Once you reach 100 points, JRides unlocks one free ride credit automatically.",
  },
  {
    question: "Can I change my payment method?",
    answer: "Yes. Open Account, go to Payment Methods, choose your preferred option, and save it.",
  },
];

const Help = () => {
  const navigate = useNavigate();
  const { state, submitSupportMessage } = useRiderAccount();
  const [query, setQuery] = useState("");
  const [sending, setSending] = useState(false);

  const handleSupportSubmit = async () => {
    if (!query.trim()) {
      toast.error("Please enter your support question first.");
      return;
    }

    setSending(true);
    const sent = submitSupportMessage(query);
    if (sent) {
      toast.success("Your message has been sent to JayRides support.");
      setQuery("");
    }
    setSending(false);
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
        <h1 className="text-lg font-bold text-foreground tracking-tight">Help</h1>
      </div>

      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mt-4 px-5 space-y-5">
        <div className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Frequently Asked Questions</h2>
          {faqs.map((faq) => (
            <div key={faq.question} className="rounded-2xl border border-border bg-card p-4">
              <p className="text-sm font-semibold text-foreground">{faq.question}</p>
              <p className="mt-1 text-sm text-muted-foreground">{faq.answer}</p>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 space-y-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-secondary flex items-center justify-center text-foreground">
              <Headset className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">Ask for support</p>
              <p className="text-sm text-muted-foreground">Send your question directly to JayRides support.</p>
            </div>
          </div>

          <textarea
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Tell JayRides what you need help with..."
            rows={5}
            className="w-full rounded-xl bg-secondary border border-border px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-foreground/20"
          />

          <button
            onClick={handleSupportSubmit}
            disabled={sending}
            className="w-full py-3.5 rounded-xl bg-foreground text-background font-semibold text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-60"
          >
            {sending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <>
                <Check className="w-4 h-4" />
                Send to JayRides
              </>
            )}
          </button>
        </div>

        {state.supportMessages.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Recent Support Messages</h2>
            {state.supportMessages.map((message) => (
              <div key={message.id} className="rounded-2xl border border-border bg-card p-4">
                <p className="text-sm text-foreground">{message.message}</p>
                <p className="mt-2 text-xs text-muted-foreground">Status: sent to JayRides</p>
              </div>
            ))}
          </div>
        )}
      </motion.div>
    </div>
  );
};

export default Help;
