import { useRef, useState } from "react";
import { motion } from "motion/react";
import { Icon } from "./Icon";

export interface TrendPoint {
  net: number;
  dateLabel: string;
}

interface TrendSparkProps {
  points: TrendPoint[];
  delay?: number;
}

/* Home sparkline — a simplified mirror of the Progress page trend
   chart's inspection pattern (src/pages/Progress.tsx TrendChart):
   pointer move/down snaps to the nearest point, a crosshair +
   readout follow it, focus shows the newest point, and the arrow
   keys / Home / End / Escape inspect from the keyboard. Values are
   net WPM of finished (non-incomplete) attempts, oldest → newest,
   prepared by Home from the same tsn_* history. */
const W = 320;
const H = 96;
const PAD_L = 8;
const PAD_R = 8;
const PAD_T = 12;
const PAD_B = 10;

export default function TrendSpark({ points, delay = 0.2 }: TrendSparkProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [active, setActive] = useState(-1);

  const hasTrend = points.length >= 2;
  const nets = points.map((p) => p.net);
  const maxY = hasTrend ? Math.max(40, ...nets) + 5 : 45;
  const xAt = (i: number) => PAD_L + (i / Math.max(1, points.length - 1)) * (W - PAD_L - PAD_R);
  const yAt = (v: number) => PAD_T + (H - PAD_T - PAD_B) - (v / maxY) * (H - PAD_T - PAD_B);
  const linePath = hasTrend
    ? nets.map((v, i) => `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`).join(" ")
    : "";
  const areaPath = hasTrend
    ? `${linePath} L${xAt(points.length - 1).toFixed(1)},${(H - PAD_B).toFixed(1)} L${PAD_L},${(H - PAD_B).toFixed(1)} Z`
    : "";

  const nearest = (clientX: number) => {
    const svg = svgRef.current;
    if (!svg) return -1;
    const rect = svg.getBoundingClientRect();
    if (!rect.width) return -1;
    const vx = ((clientX - rect.left) / rect.width) * W;
    let best = 0;
    let bd = Infinity;
    points.forEach((_, j) => {
      const d = Math.abs(xAt(j) - vx);
      if (d < bd) {
        bd = d;
        best = j;
      }
    });
    return best;
  };

  const onMove = (e: React.PointerEvent) => {
    const i = nearest(e.clientX);
    if (i >= 0) setActive(i);
  };
  const onDown = (e: React.PointerEvent) => {
    const i = nearest(e.clientX);
    if (i < 0) return;
    setActive(i);
    try {
      svgRef.current?.focus({ preventScroll: true });
    } catch {
      svgRef.current?.focus();
    }
  };
  const onKey = (e: React.KeyboardEvent) => {
    const last = points.length - 1;
    let i: number | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") i = active < 0 ? last : Math.min(last, active + 1);
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") i = active < 0 ? last : Math.max(0, active - 1);
    else if (e.key === "Home") i = 0;
    else if (e.key === "End") i = last;
    else if (e.key === "Escape") {
      setActive(-1);
      return;
    }
    if (i === null) return;
    e.preventDefault();
    setActive(i);
  };

  const ap = active >= 0 && hasTrend ? points[active] : null;
  const ax = ap ? xAt(active) : 0;
  const ay = ap ? yAt(ap.net) : 0;

  return (
    <motion.div
      className="today-cell story-span-4"
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.4, delay, ease: [0.22, 0.9, 0.3, 1] }}
    >
      <div className="tt-head">
        <span className="tile-kicker" style={{ marginBottom: 0 }}>
          <Icon name="chart" size={14} /> Speed trend
        </span>
        {hasTrend && (
          <span className="tt-when num">
            Latest {nets[nets.length - 1]} WPM · Peak {Math.max(...nets)} WPM
          </span>
        )}
      </div>

      {hasTrend ? (
        <div className="trend-plot spark-plot">
          <svg
            ref={svgRef}
            className="trend-svg"
            viewBox={`0 0 ${W} ${H}`}
            role="img"
            tabIndex={0}
            aria-label={`Line chart of net WPM across your last ${points.length} finished attempts. Focus the chart and use the left and right arrow keys to inspect each attempt.`}
            onPointerMove={onMove}
            onPointerDown={onDown}
            onPointerLeave={() => {
              if (document.activeElement !== svgRef.current) setActive(-1);
            }}
            onFocus={() => {
              if (active < 0) setActive(points.length - 1);
            }}
            onBlur={() => setActive(-1)}
            onKeyDown={onKey}
          >
            <defs>
              <linearGradient id="sparkGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.28" />
                <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d={areaPath} fill="url(#sparkGrad)" />
            <path d={linePath} fill="none" stroke="var(--accent)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            <g className={`trend-cross${ap ? " on" : ""}`} aria-hidden="true">
              <line x1={ax} x2={ax} y1={PAD_T} y2={H - PAD_B} stroke="var(--line-strong)" strokeWidth="1" />
              <circle cx={ax} cy={ay} r="7" fill="none" stroke="var(--accent)" strokeWidth="2" />
            </g>
            {points.map((p, i) => (
              <circle
                key={i}
                className={`trend-pt${i === active ? " is-active" : ""}`}
                cx={xAt(i)}
                cy={yAt(p.net)}
                r={i === active ? 5 : 3.2}
                fill="var(--bg-raise)"
                stroke="var(--accent)"
                strokeWidth="2"
              >
                <title>{`${p.dateLabel}: ${p.net} WPM`}</title>
              </circle>
            ))}
          </svg>
          <div
            className={`trend-readout num${ax / W < 0.22 ? " align-start" : ""}${ax / W > 0.78 ? " align-end" : ""}${ay / H < 0.38 ? " below" : ""}`}
            role="status"
            hidden={!ap}
            style={ap ? { left: `${(ax / W) * 100}%`, top: `${(ay / H) * 100}%` } : undefined}
          >
            {ap && (
              <>
                <span className="trend-readout-main">{ap.net} net WPM</span>
                <span className="trend-readout-sub">{ap.dateLabel}</span>
              </>
            )}
          </div>
          <div className="trend-data">
            <table>
              <caption>Net WPM across your last {points.length} finished attempts, oldest to newest</caption>
              <thead>
                <tr><th scope="col">Date</th><th scope="col">Net WPM</th></tr>
              </thead>
              <tbody>
                {points.map((p, i) => (
                  <tr key={i}><td>{p.dateLabel}</td><td>{p.net}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <p className="spark-empty">
          Your net WPM trend appears here after two finished tests.
        </p>
      )}
    </motion.div>
  );
}
