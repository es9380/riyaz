import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import { Icon } from "./Icon";

export interface ExamSpecPreviewData {
  id: string;
  name: string;
  short: string;
  body: string;
  durationMin: number;
  targetWPM: number;
  targetLabel: string;
  errorAllowance: string;
  backspace: boolean;
  evaluation: string;
}

interface ExamSpecPreviewProps {
  spec: ExamSpecPreviewData;
  totalMocks: number;
  mocksTried: number;
  bestNet: number | null;
}

const HCM_BANDS = [
  { band: "30", marks: 10 },
  { band: "31–35", marks: 12 },
  { band: "36–40", marks: 15 },
  { band: "41–45", marks: 18 },
  { band: "46–50", marks: 21 },
  { band: "51+", marks: 25 },
];

export default function ExamSpecPreview({
  spec,
  totalMocks,
  mocksTried,
  bestNet,
}: ExamSpecPreviewProps) {
  return (
    <motion.aside
      className="spec-card"
      aria-label={`${spec.short} live specification`}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: 0.14, ease: [0.22, 0.9, 0.3, 1] }}
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={spec.id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.22, ease: [0.22, 0.9, 0.3, 1] }}
        >
          <div className="spec-card-top">
            <span className="spec-badge">
              <span className="spec-dot" aria-hidden="true" />
              {spec.body}
            </span>
            <span className="spec-mocks num">
              {mocksTried}/{totalMocks} mocks
            </span>
          </div>

          <h2 className="spec-card-title">{spec.name}</h2>
          <p className="spec-card-eval">{spec.evaluation}</p>

          <div className="spec-metrics">
            <div className="spec-metric">
              <span className="sm-lbl">Duration</span>
              <span className="sm-val num">{spec.durationMin} min</span>
            </div>
            <div className="spec-metric">
              <span className="sm-lbl">Target</span>
              <span className="sm-val num">
                {spec.targetWPM ? `${spec.targetWPM} WPM` : "Complete"}
              </span>
            </div>
            <div className="spec-metric">
              <span className="sm-lbl">Backspace</span>
              <span className={`sm-val ${spec.backspace ? "ok" : "warn"}`}>
                {spec.backspace ? "Allowed" : "Locked"}
              </span>
            </div>
          </div>

          {spec.id === "hcm" ? (
            <div className="spec-bands" aria-label="HCM net WPM marks bands">
              <span className="sm-lbl">Marks scale (out of 25)</span>
              <div className="band-pills">
                {HCM_BANDS.map((b) => (
                  <span key={b.band} className="band-pill num">
                    <b>{b.band}</b>
                    <span>{b.marks}m</span>
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <div className="spec-rule-box">
              <span className="sm-lbl">Qualifying Standard</span>
              <p className="sm-rule">{spec.errorAllowance}</p>
            </div>
          )}

          <div className="spec-card-foot">
            <span className="spec-best num">
              {bestNet != null ? `Personal best: ${bestNet} WPM` : "Ready when you are"}
            </span>
            <Link className="spec-link" to={`/hub/${spec.id}`}>
              Open {spec.short} <Icon name="arrowRight" size={14} />
            </Link>
          </div>
        </motion.div>
      </AnimatePresence>
    </motion.aside>
  );
}
