import { motion } from "motion/react";

const RADIUS = 26;
const CIRC = 2 * Math.PI * RADIUS;

interface GoalRingProps {
  todayCount: number;
  goal: number;
  onDec: () => void;
  onInc: () => void;
  delay?: number;
}

export default function GoalRing({
  todayCount,
  goal,
  onDec,
  onInc,
  delay = 0.06,
}: GoalRingProps) {
  const safeGoal = Math.max(1, goal);
  const pct = Math.max(0, Math.min(1, todayCount / safeGoal));
  const offset = CIRC * (1 - pct);
  const hit = todayCount >= safeGoal;

  return (
    <motion.div
      className="today-cell story-span-4"
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.4, delay, ease: [0.22, 0.9, 0.3, 1] }}
    >
      <div className={`dual-goal${hit ? " goal-hit" : ""}`}>
        <svg
          className="mini-ring"
          viewBox="0 0 62 62"
          role="img"
          aria-label={`Daily goal: ${todayCount} of ${safeGoal} tests`}
        >
          <circle className="ring-bg" cx="31" cy="31" r={RADIUS} fill="none" strokeWidth="5" />
          <motion.circle
            className="ring-fg"
            cx="31"
            cy="31"
            r={RADIUS}
            fill="none"
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={CIRC}
            initial={{ strokeDashoffset: CIRC }}
            animate={{ strokeDashoffset: offset }}
            transition={{ duration: 0.85, ease: [0.22, 0.9, 0.3, 1] }}
            transform="rotate(-90 31 31)"
          />
        </svg>

        <div className="dual-goal-text">
          <span className="label">Daily goal</span>
          <span className="big num">
            <span>{todayCount}</span> / <span>{safeGoal}</span>
          </span>
          <div className="goal-stepper" aria-label="Adjust daily goal">
            <button type="button" onClick={onDec} aria-label="Decrease daily goal">
              −
            </button>
            <button type="button" onClick={onInc} aria-label="Increase daily goal">
              +
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
