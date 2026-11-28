import { motion } from "motion/react";

export interface SegOption {
  id: string;
  label: string;
}

interface SegmentedControlProps {
  options: SegOption[];
  value: string;
  onChange: (id: string) => void;
  layoutId: string;
  ariaLabel: string;
  className?: string;
}

export default function SegmentedControl({
  options,
  value,
  onChange,
  layoutId,
  ariaLabel,
  className = "",
}: SegmentedControlProps) {
  return (
    <div className={`seg-motion ${className}`} role="group" aria-label={ariaLabel}>
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            className="seg-motion-btn"
            aria-pressed={active}
            onClick={() => onChange(opt.id)}
          >
            {active && (
              <motion.span
                className="seg-motion-pill"
                layoutId={layoutId}
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
                aria-hidden="true"
              />
            )}
            <span className="seg-motion-lbl">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
