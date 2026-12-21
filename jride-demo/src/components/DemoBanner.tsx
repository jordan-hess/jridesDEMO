import { Info } from "lucide-react";

/**
 * Shown on every screen so nobody mistakes the demo for a real service.
 * Its height is --demo-banner-h (index.css); full-height screens subtract it.
 */
const DemoBanner = () => (
  <div
    role="note"
    className="sticky top-0 z-50 flex h-[var(--demo-banner-h)] items-center justify-center gap-1.5 bg-foreground px-3 text-[11px] font-medium text-background"
  >
    <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
    <span className="truncate">Demo: no real rides or payments. All data stays in your browser.</span>
  </div>
);

export default DemoBanner;
