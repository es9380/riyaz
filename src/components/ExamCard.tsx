import React, { useRef } from "react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import { Icon } from "./Icon";

export interface ExamSpecItem {
  id: string;
  name: string;
  short: string;
  posts?: string;
  durationMin: number;
  targetWPM: number;
  backspace: boolean;
}

interface ExamCardProps {
  spec: ExamSpecItem;
  index: number;
  mocksTried: number;
  totalMocks: number;
  bestNet: number | null;
  passedCount?: number;
  showPosts?: boolean;
}

export default function ExamCard({
  spec,
  index,
  mocksTried,
  totalMocks,
  bestNet,
  passedCount = 0,
  showPosts = false,
}: ExamCardProps) {
  const ref = useRef<HTMLAnchorElement>(null);
  const pct = totalMocks ? Math.round((mocksTried / totalMocks) * 100) : 0;

  const onMouseMove = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${e.clientX - r.left}px`);
    el.style.setProperty("--my", `${e.clientY - r.top}px`);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.38, delay: index * 0.055, ease: [0.22, 0.9, 0.3, 1] }}
    >
      <Link
        ref={ref}
        className="exam-row"
        to={`/hub/${spec.id}`}
        onMouseMove={onMouseMove}
      >
        <span className="er-index num" aria-hidden="true">
          {String(index + 1).padStart(2, "0")}
        </span>

        <span className="er-body">
          <span className="er-name">{spec.name}</span>
          {showPosts && spec.posts && <span className="er-meta">{spec.posts}</span>}
          <span className="er-chips">
            <span className="chip">
              <Icon name="clock" size={12} /> {spec.durationMin} min
            </span>
            <span className="chip">
              <Icon name="target" size={12} />{" "}
              {spec.targetWPM ? `${spec.targetWPM} WPM` : "Complete text"}
            </span>
            <span className="chip">
              {spec.backspace ? "Backspace On" : "Backspace Off"}
            </span>
            {bestNet != null && (
              <span className="chip chip-ok">
                <Icon name="trophy" size={12} /> Best {bestNet} WPM
              </span>
            )}
            {passedCount > 0 && (
              <span className="chip chip-ok">
                <Icon name="check" size={12} /> {passedCount} passed
              </span>
            )}
          </span>
        </span>

        <span className="er-side">
          <span className="er-count num">
            {mocksTried}
            <span className="er-total">/{totalMocks}</span>
          </span>
          <span className="mini-meter er-meter" aria-hidden="true">
            <i className="fill-accent" style={{ width: `${pct}%` }} />
          </span>
          <span className="label er-done-lbl">Mocks done</span>
        </span>
      </Link>
    </motion.div>
  );
}
