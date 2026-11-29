import React, { useEffect, useRef, useState } from "react";
import { motion, useInView } from "motion/react";

interface BentoTileProps {
  kicker: React.ReactNode;
  value: number;
  unit?: string;
  sublabel: string;
  delay?: number;
  valueClassName?: string;
  spanClassName?: string;
  children?: React.ReactNode;
}

export default function BentoTile({
  kicker,
  value,
  unit,
  sublabel,
  delay = 0,
  valueClassName = "",
  spanClassName = "",
  children,
}: BentoTileProps) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.25 });
  /* Start at the count-up's start value (0) so the tile never flashes its
     final value before the animation runs; reduced motion keeps the final
     value immediately (the effect below also re-asserts it). */
  const [display, setDisplay] = useState(() =>
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? value
      : 0
  );

  useEffect(() => {
    if (!inView) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setDisplay(value);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const dur = 680;
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(Math.round(eased * value));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [inView, value]);

  const onMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${e.clientX - r.left}px`);
    el.style.setProperty("--my", `${e.clientY - r.top}px`);
  };

  return (
    <motion.div
      ref={ref}
      className={`today-cell spotlight-tile ${spanClassName}`}
      onMouseMove={onMouseMove}
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.4, delay, ease: [0.22, 0.9, 0.3, 1] }}
    >
      <div className="readout">
        <span className="tile-kicker">{kicker}</span>
        <span className={`readout-value num ${valueClassName}`}>
          {display}
          {unit && <span className="unit">{unit}</span>}
        </span>
        {children}
        <span className="label">{sublabel}</span>
      </div>
    </motion.div>
  );
}
