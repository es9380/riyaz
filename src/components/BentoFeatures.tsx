import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import { COUNTS } from "data/counts.js";
import { Icon } from "./Icon";
import { visibleDrillCount } from "../lib/drills";

/* Features bento — same 21st.dev "Bento Grid Features" (#26645)
   design contract as the grid it replaces: 12-column grid, mixed
   tile spans, an illustrated/media zone on top of each tile and a
   text zone below separated by a border, badge + centred heading
   above the grid, small animated illustrations. Implemented in
   Riyaz's own plain-CSS system (src/styles/app.css, .bento-*
   classes) — no Tailwind. Tiles describe what Riyaz DOES (features,
   not exams — exams live in the Exams tab), copy is Riyaz's own
   wording from its pages/FAQ, and every tile links to a real route
   from src/App.tsx. */

function TileIllustration({ kind }: { kind: string }) {
  switch (kind) {
    case "paper":
      return (
        <div className="bento-art art-sheet" aria-hidden="true">
          <div className="art-line"><i className="w40 ok" /><i className="w24 ok" /><i className="w32 ok" /><span className="art-caret" /></div>
          <div className="art-line"><i className="w28 ok" /><i className="w36" /><i className="w20" /></div>
          <div className="art-line"><i className="w44" /><i className="w24" /></div>
          <span className="art-sheet-toggle"><i>Top</i><i className="on">Bottom</i></span>
        </div>
      );
    case "verdict":
      return (
        <div className="bento-art art-verdict" aria-hidden="true">
          <span className="art-stamp art-stamp-qual">Qualified</span>
          <span className="art-stamp art-stamp-practice">Practice result</span>
          <div className="art-line"><i className="w36 ok" /><i className="w28 ok" /></div>
          <div className="art-line"><i className="w44 ok" /><i className="w20" /></div>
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
    case "progress":
      return (
        <div className="bento-art art-spark" aria-hidden="true">
          <svg viewBox="0 0 300 92" className="art-spark-svg">
            <path d="M8 74 L52 62 L96 68 L140 44 L184 52 L228 28 L272 34 L292 16" className="spark-line" />
            <circle cx="292" cy="16" r="4.5" className="spark-dot" />
          </svg>
          <span className="art-spark-lbl">Speed trend · consistency</span>
        </div>
      );
    default:
      return (
        <div className="bento-art art-device" aria-hidden="true">
          <span className="art-device-frame">
            <i className="art-device-bar" />
            <i className="art-device-line w60" />
            <i className="art-device-line w44" />
            <span className="art-device-check"><Icon name="check" size={13} /></span>
          </span>
          <span className="art-device-lbl">Saved on this device only</span>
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
}

const TILES: TileDef[] = [
  {
    kind: "paper",
    span: "bento-span-8",
    badge: "Exam sheet",
    title: "Paper View",
    body: "The real exam sheet on screen — type the passage in front of you, with the sheet in Top or Bottom mode.",
    meta: "Top · Bottom modes",
    to: "/arena",
    cta: "Try a test",
  },
  {
    kind: "verdict",
    span: "bento-span-4",
    badge: "Scoring",
    badgeAlt: true,
    title: "Marks & verdict, the real way",
    body: "Marks and qualification are stamped only when the full passage is typed or the full time runs out — anything shorter is a practice result.",
    meta: "Official rules · honest scoring",
    to: "/arena",
    cta: "Start a test",
  },
  {
    kind: "drills",
    span: "bento-span-4",
    badge: "Drills",
    title: "Drills & warm-ups",
    body: "Master weak words, warm-ups and finger patterns.",
    /* Filled in at render from the shared visible-drill count
       (src/lib/drills) — COUNTS.drills includes the hidden Part 4. */
    meta: "",
    to: "/studio",
    cta: "Open Drills",
  },
  {
    kind: "progress",
    span: "bento-span-4",
    badge: "Progress",
    title: "Progress & insights",
    body: "Your speed trend, accuracy, and saved breakdowns — plus the consistency of your last days of practice.",
    meta: "Trend · consistency · history",
    to: "/progress",
    cta: "See Progress",
  },
  {
    kind: "device",
    span: "bento-span-12",
    badge: "Private",
    title: "Your data stays on your device",
    body: "Everything works immediately on your device, and your results, best scores and streaks save locally. No account needed — start right now as a guest, and sign in to sync them across devices.",
    meta: "Stays on your device · Sign in to sync",
    to: "/progress",
    cta: "Export a backup",
  },
];

export default function BentoFeatures() {
  /* Same lazily-loaded drill data + shared visibility filter Studio
     uses, so this tile's count always matches the Studio list and the
     mastery total. */
  const [drillCount, setDrillCount] = useState<number | null>(null);
  useEffect(() => {
    let on = true;
    import("data/drills.js")
      .then((m) => {
        if (on) setDrillCount(visibleDrillCount(m.DRILLS || []));
      })
      .catch(() => {});
    return () => {
      on = false;
    };
  }, []);

  return (
    <div className="bento-wrap">
      <div className="bento-head">
        <span className="bento-badge">Features</span>
        <h2 id="featuresH">
          Practice, scored the <span className="shiny-text">real way</span>
        </h2>
        <p>Official exam rules, exact timers, and honest mistake scoring.</p>
      </div>

      <div className="bento-grid">
        {TILES.map((tile, idx) => {
          const meta =
            tile.kind === "drills"
              ? drillCount !== null
                ? `${drillCount} drills · ${COUNTS.warmups} warm-ups`
                : ""
              : tile.meta;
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
                <div className="bento-meta num">{meta}</div>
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
