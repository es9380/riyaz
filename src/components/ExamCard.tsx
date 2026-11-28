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
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.08 }}
      transition={{ duration: 0.42, delay: index * 0.06, ease: [0.22, 0.9, 0.3, 1] }}
      style={{ height: "100%" }}
    >
      <Link
        ref={ref}
        className="exam-card"
        to={`/hub/${spec.id}`}
        onMouseMove={onMouseMove}
      >
        <div className="ec-top">
          <span className="ec-index num" aria-hidden="true">
            {String(index + 1).padStart(2, "0")}
          </span>
          <span className="ec-count num">
            {mocksTried}
            <span className="ec-total">/{totalMocks}</span>
          </span>
        </div>

        <div className="ec-body">
          <h3 className="ec-name">{spec.name}</h3>
          {showPosts && spec.posts && <p className="ec-meta">{spec.posts}</p>}
          <div className="ec-chips">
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
          </div>
        </div>

        <div className="ec-foot">
          <div className="ec-meter-wrap">
            <span className="mini-meter ec-meter" aria-hidden="true">
              <i className="fill-accent" style={{ width: `${pct}%` }} />
            </span>
            <span className="label">{pct}% completed</span>
          </div>
          <span className="ec-cta">
            Open Hub <Icon name="arrowRight" size={14} />
          </span>
        </div>
      </Link>
    </motion.div>
  );
}
