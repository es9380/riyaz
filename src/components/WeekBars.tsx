import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";

export interface DayEntry {
  label: string;
  full: string;
  minutes: number;
  tests: number;
  today: boolean;
}

interface WeekBarsProps {
  days: DayEntry[];
  weekMin: number;
  delay?: number;
}

export default function WeekBars({ days, weekMin, delay = 0.18 }: WeekBarsProps) {
  const [selectedIdx, setSelectedIdx] = useState(Math.max(0, days.length - 1));
  const revertRef = useRef<number | null>(null);
  const maxMin = Math.max(30, ...days.map((d) => d.minutes));

  useEffect(() => {
    setSelectedIdx(Math.max(0, days.length - 1));
  }, [days.length]);

  useEffect(() => {
    return () => {
      if (revertRef.current) window.clearTimeout(revertRef.current);
    };
  }, []);

  const pickDay = (idx: number) => {
    setSelectedIdx(idx);
    if (revertRef.current) window.clearTimeout(revertRef.current);
    const d = days[idx];
    if (d && !d.today) {
      revertRef.current = window.setTimeout(() => {
        setSelectedIdx(Math.max(0, days.length - 1));
      }, 4500);
    }
  };

  const active = days[selectedIdx] || days[days.length - 1];

  return (
    <motion.div
      className="today-cell wide story-span-4"
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.4, delay, ease: [0.22, 0.9, 0.3, 1] }}
    >
      <div className="tt-head">
        <span className="tt-total num">{active ? `${active.minutes} min` : "0 min"}</span>
        <span className="tt-when">
          {active
            ? `${active.today ? "Today" : active.full || active.label} · ${active.tests} test${active.tests === 1 ? "" : "s"}${active.today ? ` · ${weekMin}m this week` : ""}`
            : `${weekMin}m this week`}
        </span>
      </div>

      <div className="tt-bars" role="group" aria-label="Typing time, last 7 days">
        {days.map((d, i) => {
          const pct = Math.max(10, Math.round((d.minutes / maxMin) * 100));
          return (
            <button
              key={`${d.label}-${i}`}
              type="button"
              className={`tt-bar${i === selectedIdx ? " sel" : ""}`}
              aria-label={`${d.full || d.label}, ${d.minutes} minutes, ${d.tests} test${d.tests === 1 ? "" : "s"}`}
              onMouseEnter={() => pickDay(i)}
              onClick={() => pickDay(i)}
              onFocus={() => pickDay(i)}
            >
              <motion.i
                initial={{ height: "10%" }}
                whileInView={{ height: `${pct}%` }}
                viewport={{ once: true }}
                transition={{ duration: 0.55, delay: 0.04 * i, ease: [0.22, 0.9, 0.3, 1] }}
              />
            </button>
          );
        })}
      </div>

      <div className="tt-days" aria-hidden="true">
        {days.map((d, i) => (
          <span key={`${d.label}-lbl-${i}`}>{d.label}</span>
        ))}
      </div>
    </motion.div>
  );
}
