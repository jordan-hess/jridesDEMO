import { Search } from "lucide-react";

interface WhereToInputProps {
  onFocus: () => void;
}

const WhereToInput = ({ onFocus }: WhereToInputProps) => {
  return (
    <button
      onClick={onFocus}
      className="w-full flex items-center gap-3 p-4 rounded-xl bg-secondary border border-border text-left transition-all hover:border-foreground/20 active:scale-[0.98]"
    >
      <Search className="w-5 h-5 text-foreground" />
      <span className="text-base font-semibold text-foreground">Where to?</span>
    </button>
  );
};

export default WhereToInput;
