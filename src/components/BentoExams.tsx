import { Link } from "react-router-dom";
import { motion } from "motion/react";
import { COUNTS } from "data/counts.js";
import { Icon } from "./Icon";

/* Bento exam grid — ported design contract from the 21st.dev
   "Bento Grid Features" component (id 26645, shadcnspace):
   12-column grid, mixed tile spans, an illustrated/media zone on
   top of each tile and a text zone below separated by a border,
   badge + centred heading above the grid, small animated
   illustrations. Implemented in Riyaz's own plain-CSS system
   (src/styles/app.css, .bento-* classes) — no Tailwind, and the
   stock copy/illustrations are replaced with Riyaz's real exams,
   real counts and real routes. */

export interface BentoExamStat {
  mocksTried: number;
  bestNet: number | null;
}

interface BentoExamsProps {
  statsByExam: Record<string, BentoExamStat>;
}

function TileIllustration({ kind }: { kind: string }) {
  switch (kind) {
    case "hcm":
      return (
        <div className="bento-art art-sheet" aria-hidden="true">
          <div className="art-line"><i className="w40 ok" /><i className="w24 ok" /><i className="w32 ok" /><span className="art-caret" /></div>
          <div className="art-line"><i className="w28 ok" /><i className="w36 bad" /><i className="w20" /></div>
          <div className="art-line"><i className="w44" /><i className="w24" /></div>
          <span className="art-stamp">30 WPM bar</span>
        </div>
      );
    case "chsl":
      return (
        <div className="bento-art art-gauge" aria-hidden="true">
          <svg viewBox="0 0 120 70" className="art-gauge-svg">
            <path d="M12 62 A 52 52 0 0 1 108 62" className="gauge-bg" />
            <path d="M12 62 A 52 52 0 0 1 108 62" className="gauge-fg" />
          </svg>
          <span className="art-gauge-num num">≤7%</span>
          <span className="art-gauge-lbl">error cap · UR</span>
        </div>
      );
    case "cgl":
      return (
        <div className="bento-art art-bars" aria-hidden="true">
          <i style={{ ["--h" as string]: "38%" }} />
          <i style={{ ["--h" as string]: "62%" }} />
          <i style={{ ["--h" as string]: "50%" }} />
          <i style={{ ["--h" as string]: "82%" }} />
          <i style={{ ["--h" as string]: "68%" }} />
          <i style={{ ["--h" as string]: "96%" }} />
          <span className="art-bars-lbl">15 min · ~2,000 keystrokes</span>
        </div>
      );
    case "rrb":
      return (
        <div className="bento-art art-track" aria-hidden="true">
          <div className="art-rail" />
          <div className="art-ties"><i /><i /><i /><i /><i /><i /><i /></div>
          <span className="art-train-dot" />
          <span className="art-track-lbl">First 5% of words penalty-free</span>
        </div>
      );
    case "drills":
      return (
        <div className="bento-art art-keys" aria-hidden="true">
          {["A", "S", "D", "F", "J", "K", "L", ";"].map((k, i) => (
            <span key={k} className="art-key" style={{ ["--d" as string]: `${i * 0.14}s` }}>
              {k}
            </span>
          ))}
          <span className="art-keys-lbl">Home-row first</span>
        </div>
      );
    default:
      return (
        <div className="bento-art art-vocab" aria-hidden="true">
          {["affidavit", "tribunal", "sanction", "vigilance", "grievance"].map((w, i) => (
            <span key={w} className="art-chip" style={{ ["--d" as string]: `${i * 0.35}s` }}>
              {w}
            </span>
          ))}
        </div>
      );
  }
}

interface TileDef {
  kind: string;
  span: string;
  badge: string;
  badgeAlt?: boolean;
  title: string;
  body: string;
  meta: string;
  to: string;
  cta: string;
  examId?: string;
}

export default function BentoExams({ statsByExam }: BentoExamsProps) {
  const mocks = COUNTS.mocks;
  const tiles: TileDef[] = [
    {
      kind: "hcm",
      span: "bento-span-8",
      badge: "Flagship",
      title: "Delhi Police HCM",
      body: "Head Constable Ministerial typing test — 10-minute paper-to-screen mocks at the real 30 WPM bar, scored exactly like the exam.",
      meta: `${mocks.hcm} full mocks · 10 min each`,
      to: "/hub/hcm",
      cta: "Open Hub",
      examId: "hcm",
    },
    {
      kind: "chsl",
      span: "bento-span-4",
      badge: "SSC",
      badgeAlt: true,
      title: "SSC CHSL",
      body: "Skill test practice with the official error-percentage rules and full-length passages at exam length.",
      meta: `${mocks.chsl} full mocks · 10 min each`,
      to: "/hub/chsl",
      cta: "Open Hub",
      examId: "chsl",
    },
    {
      kind: "cgl",
      span: "bento-span-4",
      badge: "SSC",
      badgeAlt: true,
      title: "SSC CGL DEST",
      body: "Data Entry Speed Test passages and scoring — finish inside 15 minutes with your error % inside the cap.",
      meta: `${mocks.cgl} full mocks · 15 min each`,
      to: "/hub/cgl",
      cta: "Open Hub",
      examId: "cgl",
    },
    {
      kind: "rrb",
      span: "bento-span-4",
      badge: "Railways",
      badgeAlt: true,
      title: "RRB NTPC",
      body: "Typing skill test with the official 5% error exemption applied the way RRB applies it — and Backspace off, like the real CBTST.",
      meta: `${mocks.rrb} full mocks · 10 min each`,
      to: "/hub/rrb",
      cta: "Open Hub",
      examId: "rrb",
    },
    {
      kind: "drills",
      span: "bento-span-4",
      badge: "Drills",
      title: "Drills & Warm-ups",
      body: "Master weak words, warm-ups, finger patterns, and exam vocabulary.",
      meta: `${COUNTS.drills} drills · ${COUNTS.warmups} warm-ups`,
      to: "/studio",
      cta: "Open Drills",
    },
    {
      kind: "vocab",
      span: "bento-span-12",
      badge: "Vocab",
      title: "Vocabulary",
      body: "The exam word bank — government and official vocabulary, practised as focused drills until the words are automatic.",
      meta: "Exam Word Bank",
      to: "/vocab",
      cta: "Open Vocab",
    },
  ];

  return (
    <div className="bento-wrap">
      <div className="bento-head">
        <span className="bento-badge">Exams · Drills · Vocab</span>
        <h2 id="examsH">
          Pick your <span className="shiny-text">exam</span>
        </h2>
        <p>Every hub follows its own official rules — marking, timing and qualification.</p>
      </div>

      <div className="bento-grid">
        {tiles.map((tile, idx) => {
          const st = tile.examId ? statsByExam[tile.examId] : undefined;
          return (
            <motion.div
              key={tile.kind}
              className={`bento-cell ${tile.span}`}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.12 }}
              transition={{ duration: 0.42, delay: (idx % 3) * 0.06, ease: [0.22, 0.9, 0.3, 1] }}
            >
              <Link className="bento-tile" to={tile.to}>
                <div className="bento-media">
                  <span className={`bento-tag${tile.badgeAlt ? " alt" : ""}`}>{tile.badge}</span>
                  <TileIllustration kind={tile.kind} />
                </div>
                <div className="bento-text">
                  <h3>{tile.title}</h3>
                  <p>{tile.body}</p>
                  <div className="bento-meta num">
                    {tile.meta}
                    {st && st.mocksTried > 0 ? ` · ${st.mocksTried} attempted` : ""}
                    {st && st.bestNet != null ? ` · Best ${st.bestNet} WPM` : ""}
                  </div>
                  <span className="bento-go">
                    {tile.cta} <Icon name="arrowRight" size={14} />
                  </span>
                </div>
              </Link>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
