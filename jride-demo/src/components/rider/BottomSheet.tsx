import { motion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";

interface BottomSheetProps {
  height: number;
  children: React.ReactNode;
}

const BottomSheet = ({ height, children }: BottomSheetProps) => {
  const [viewportHeight, setViewportHeight] = useState(() =>
    typeof window === "undefined" ? 800 : window.innerHeight
  );

  useEffect(() => {
    const updateViewportHeight = () => {
      setViewportHeight(window.innerHeight);
    };

    updateViewportHeight();
    window.addEventListener("resize", updateViewportHeight);
    window.addEventListener("orientationchange", updateViewportHeight);

    return () => {
      window.removeEventListener("resize", updateViewportHeight);
      window.removeEventListener("orientationchange", updateViewportHeight);
    };
  }, []);

  const boundedHeight = useMemo(
    () => Math.min(height, Math.max(260, viewportHeight - 12)),
    [height, viewportHeight]
  );

  return (
    <motion.div
      className="absolute bottom-0 left-0 right-0 z-20 max-h-[calc(100dvh-var(--demo-banner-h)-8px)] bg-card rounded-t-2xl border-t border-border"
      style={{ boxShadow: "0 -4px 20px rgba(0,0,0,0.08)" }}
      animate={{ height: boundedHeight }}
      transition={{ type: "spring", stiffness: 300, damping: 30 }}
    >
      <div className="flex justify-center pt-3 pb-2">
        <div className="grabber-bar" />
      </div>
      <div className="h-[calc(100%-28px)] overflow-y-auto overscroll-contain px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:px-5">
        {children}
      </div>
    </motion.div>
  );
};

export default BottomSheet;
