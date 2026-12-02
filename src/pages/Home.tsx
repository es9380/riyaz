import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import { COUNTS } from "data/counts.js";
import { EXAM_SPECS, specOf } from "data/examSpecs.js";
import * as store from "core/store.js";
import * as stats from "core/stats.js";
import { useExamId } from "../state";
import { Icon } from "../components/Icon";
import ParticleGlobe from "../components/ParticleGlobe";
import PracticeSheet from "../components/PracticeSheet";
import SegmentedControl from "../components/SegmentedControl";
import BentoTile from "../components/BentoTile";
import GoalRing from "../components/GoalRing";
import WeekBars, { DayEntry } from "../components/WeekBars";
import FaqAccordion from "../components/FaqAccordion";
import RotatingTagline from "../components/RotatingTagline";
import CountUpStrip from "../components/CountUpStrip";
import BentoFeatures from "../components/BentoFeatures";
import TrendSpark, { TrendPoint } from "../components/TrendSpark";

interface HistoryEntry {
  ts?: string;
  dateStr?: string;
  examId?: string;
  mode?: string;
  testId?: string;
  net?: number;
  acc?: number;
  durSec?: number;
  min?: number;
  incomplete?: boolean;
  weakWords?: Record<string, number>;
}

function sameDay(ts: string | number | undefined, ref: number | Date): boolean {
  if (!ts) return false;
  const a = new Date(ts);
  const b = new Date(ref);
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function calcStreak(hist: HistoryEntry[]): number {
  const daysSet = new Set(
    hist
      .filter((h) => h.ts && !h.incomplete)
      .map((h) => {
        const d = new Date(h.ts!);
        return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      })
  );
  let streak = 0;
  const d = new Date();
  for (let i = 0; i < 365; i++) {
    const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    if (daysSet.has(key)) {
      streak++;
      d.setDate(d.getDate() - 1);
    } else if (i === 0) {
      d.setDate(d.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}

function buildDays(hist: HistoryEntry[]): DayEntry[] {
  const testsOn = (ref: Date) =>
    hist.filter((h) => sameDay(h.ts, ref) && !h.incomplete).length;
  let raw: Array<{ date?: Date; seconds?: number }> = [];
  try {
    /* Minutes must exclude incomplete attempts, exactly like the test
       count below: legacy typingTimeByDay sums every entry it is given,
       so hand it the complete-only history (React-side filter only —
       src/legacy/ is untouched). */
    raw = stats.typingTimeByDay(hist.filter((h) => !h.incomplete)) || [];
  } catch {}
  if (raw.length) {
    return raw.slice(-7).map((d, i, arr) => {
      const date = d.date ? new Date(d.date) : new Date();
      return {
        label: date.toLocaleDateString("en-IN", { weekday: "short" }),
        full: date.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" }),
        minutes: Math.round((d.seconds || 0) / 60),
        tests: testsOn(date),
        today: i === arr.length - 1,
      };
    });
  }
  const out: DayEntry[] = [];
  const now = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const sec = hist
      .filter((h) => sameDay(h.ts, d) && !h.incomplete)
      .reduce((s, h) => s + (h.durSec || (h.min || 0) * 60), 0);
    out.push({
      label: d.toLocaleDateString("en-IN", { weekday: "short" }),
      full: d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" }),
      minutes: Math.round(sec / 60),
      tests: testsOn(d),
      today: i === 0,
    });
  }
  return out;
}

/* Overall best net WPM across finished attempts (incomplete attempts
   excluded, exactly as the Progress page's Best Net readout does). */
function overallBestNet(hist: HistoryEntry[]): number | null {
  const complete = hist.filter((h) => !h.incomplete && typeof h.net === "number");
  return complete.length ? Math.max(...complete.map((h) => Math.round(h.net || 0))) : null;
}

/* Sparkline points: finished attempts, oldest → newest, last 14 —
   the same slice-and-reverse shape the Progress trend chart uses. */
function buildTrend(hist: HistoryEntry[]): TrendPoint[] {
  return [...hist]
    .filter((h) => !h.incomplete && typeof h.net === "number" && h.ts)
    .sort((a, b) => new Date(b.ts || 0).getTime() - new Date(a.ts || 0).getTime())
    .slice(0, 14)
    .reverse()
    .map((h) => ({
      net: Math.max(0, Math.round(h.net || 0)),
      dateLabel:
        h.dateStr ||
        new Date(h.ts || "").toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
    }));
}

function getNextRecommendation(hist: HistoryEntry[], examId: string) {
  const spec = specOf(examId) || EXAM_SPECS[0];
  let raw: { state?: string; keys?: Array<{ key: string }> } | null = null;
  try {
    raw = stats.nextStep(hist, examId);
  } catch {}

  if (raw?.state === "weak" && raw.keys?.length) {
    const keys = raw.keys.map((k) => (k.key === " " ? "space" : k.key)).join(", ");
    return {
      title: `Drill the keys costing you accuracy: ${keys}`,
      ctaLabel: "Open Drills",
      to: "/studio",
    };
  }
  if (raw?.state === "clean") {
    return {
      title: `Clean rhythm — take your next ${spec.short} mock`,
      ctaLabel: "Open Mock List",
      to: `/hub/${examId}`,
    };
  }
  return {
    title: `Take your first ${spec.short} mock to set a baseline`,
    ctaLabel: "Open Mock List",
    to: `/hub/${examId}`,
  };
}

const FAQ_ITEMS = [
  {
    q: "Is TypeSetu really free?",
    a: "Yes. Core practice is completely free — full-length mocks and drills for every exam. Start right now as a guest: no sign-up, no payment.",
  },
  {
    q: "How is my score calculated?",
    a: "By each exam's official rules — the same formulas, mistake counts and exemptions the real test applies. Marks and qualification are stamped only when the full passage is typed or the full time runs out, exactly like the real exam.",
  },
  {
    q: "Which exams are covered?",
    a: "Delhi Police HCM typing is the flagship. TypeSetu also covers SSC CHSL, SSC CGL DEST and RRB NTPC typing tests, plus focused drills — each hub follows its own official pattern, timing and marking.",
  },
  {
    q: "Do I need an account?",
    a: "No. Everything works immediately on your device, and your results, best scores and streaks save locally. Sign in only if you want them synced across your devices.",
  },
];

export default function Home() {
  const heroRef = useRef<HTMLElement>(null);
  const [examId, setExamId] = useExamId();
  const [goal, setGoal] = useState(() => Math.max(1, store.goal() || 2));
  const [hist] = useState<HistoryEntry[]>(() => store.history());

  useEffect(() => {
    const onPrefs = () => setGoal(Math.max(1, store.goal() || 2));
    window.addEventListener("ts:prefs", onPrefs);
    return () => window.removeEventListener("ts:prefs", onPrefs);
  }, []);

  const spec = specOf(examId) || EXAM_SPECS[0];
  const todayCount = hist.filter((h) => sameDay(h.ts, Date.now()) && !h.incomplete).length;
  const streak = calcStreak(hist);
  const days = buildDays(hist);
  const weekMin = days.reduce((s, d) => s + d.minutes, 0);
  const bestNet = overallBestNet(hist);
  const trendPts = buildTrend(hist);

  let readyPct = 0;
  let readyN = 0;
  try {
    const r = stats.readiness(hist, examId);
    if (r && typeof r.pct === "number") readyPct = r.pct;
    if (r && typeof r.n === "number") readyN = r.n;
  } catch {}
  const readyTier = readyPct >= 75 ? "ok" : readyPct >= 40 ? "mid" : "low";
  const nextStep = getNextRecommendation(hist, examId);

  const sheetTarget = spec.targetWPM ? `${spec.targetWPM} WPM` : "Complete text";
  const sheetRule =
    spec.id === "hcm" ? "Marks 25" : spec.backspace ? "Backspace On" : "Backspace Off";

  const changeGoal = (next: number) => {
    store.setGoal(next);
    setGoal(Math.max(1, store.goal() || 2));
    window.dispatchEvent(new CustomEvent("ts:prefs"));
  };

  return (
    <div className="home-page">
      {/* ——— Hero: centred refined-v2 (aurora + particle globe backdrop
          from AmbientBackground / ParticleGlobe, centred rotating
          tagline, shiny-sweep CTA, exam-wise count-up strip) ——— */}
      <section ref={heroRef} className="hero-v2">
        <ParticleGlobe hostRef={heroRef} />
        <div className="hero-v2-inner">
          <motion.span
            className="hero-pill"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 0.9, 0.3, 1] }}
          >
            Typing practice for government exams
          </motion.span>

          <RotatingTagline />

          <motion.p
            className="hero-sub"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.12, ease: [0.22, 0.9, 0.3, 1] }}
          >
            Official exam rules, exact timers, and honest mistake scoring.
          </motion.p>

          <motion.div
            className="hero-ctas hero-ctas-centre"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.18, ease: [0.22, 0.9, 0.3, 1] }}
          >
            <Link className="btn btn-primary btn-lg btn-shine-sweep" to={`/hub/${examId}`}>
              <Icon name="play" size={15} />
              <span>Start a mock test</span>
            </Link>
            <Link className="btn btn-lg" to="/progress">
              <Icon name="chart" size={15} />
              <span>See your results</span>
            </Link>
          </motion.div>

          <motion.div
            className="hero-switcher-wrap hero-switcher-centre"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.22, ease: [0.22, 0.9, 0.3, 1] }}
          >
            <SegmentedControl
              options={EXAM_SPECS.map((s) => ({ id: s.id, label: s.short }))}
              value={examId}
              onChange={setExamId}
              layoutId="hero-exam-pill"
              ariaLabel="Your active exam"
            />
          </motion.div>

          <CountUpStrip
            items={[
              { to: COUNTS.mocks.hcm, label: "Delhi Police HCM mocks" },
              { to: COUNTS.mocks.chsl, label: "SSC CHSL mocks" },
              { to: COUNTS.mocks.cgl, label: "SSC CGL DEST mocks" },
              { to: COUNTS.mocks.rrb, label: "Railways · RRB NTPC mocks" },
            ]}
          />
        </div>

        <PracticeSheet
          examShort={spec.short}
          durationMin={spec.durationMin}
          targetLabel={sheetTarget}
          ruleLabel={sheetRule}
        />
      </section>

      {/* ——— Your Story Today ——— */}
      <section className="section" aria-labelledby="todayH">
        <div className="section-head">
          <h2 id="todayH">Your Story Today</h2>
          <span className="aside">
            {streak ? (
              <>
                <Icon name="flame" size={14} /> {streak}-day streak ·{" "}
              </>
            ) : null}
            {new Date().toLocaleDateString("en-IN", {
              weekday: "short",
              day: "numeric",
              month: "short",
            })}
          </span>
        </div>

        <div className="story-grid">
          <BentoTile
            spanClassName="story-span-3"
            kicker={
              <>
                <Icon name="check" size={14} /> Done today
              </>
            }
            value={todayCount}
            sublabel={
              todayCount >= goal
                ? "Daily goal met"
                : `${goal - todayCount} to daily goal`
            }
            delay={0}
          />

          <BentoTile
            spanClassName="story-span-3"
            kicker={
              <>
                <Icon name="flame" size={14} /> Streak
              </>
            }
            value={streak}
            unit={streak === 1 ? "day" : "days"}
            sublabel={streak ? "Keep it going" : "Start today"}
            delay={0.05}
          />

          <BentoTile
            spanClassName="story-span-3"
            kicker={
              <>
                <Icon name="trophy" size={14} /> Best WPM
              </>
            }
            value={bestNet ?? 0}
            unit="WPM"
            sublabel={bestNet != null ? "Fastest finished result" : "No finished test yet"}
            delay={0.1}
          />

          <BentoTile
            spanClassName="story-span-3"
            kicker={
              <>
                <Icon name="target" size={14} /> Readiness
              </>
            }
            value={readyPct}
            unit="%"
            valueClassName={`ready-${readyTier}`}
            sublabel={
              readyN > 0
                ? `From your last ${readyN} attempt${readyN === 1 ? "" : "s"}`
                : "No mock yet"
            }
            delay={0.15}
          >
            <div className="mini-meter" aria-hidden="true">
              <i className={`fill-${readyTier}`} style={{ width: `${readyPct}%` }} />
            </div>
          </BentoTile>

          <GoalRing
            todayCount={todayCount}
            goal={goal}
            onDec={() => changeGoal(goal - 1)}
            onInc={() => changeGoal(goal + 1)}
            delay={0.05}
          />

          <WeekBars days={days} weekMin={weekMin} delay={0.1} />

          <TrendSpark points={trendPts} delay={0.15} />
        </div>

        <motion.div
          className="next-step"
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.4, ease: [0.22, 0.9, 0.3, 1] }}
        >
          <span className="ns-ico" aria-hidden="true">
            <Icon name="bolt" size={19} />
          </span>
          <div className="ns-text">
            <p className="label">Recommended next</p>
            <p className="ns-title">{nextStep.title}</p>
          </div>
          <Link className="btn btn-primary btn-sheen" to={nextStep.to}>
            <Icon name="arrowRight" size={15} />
            <span>{nextStep.ctaLabel}</span>
          </Link>
        </motion.div>
      </section>

      {/* ——— Features bento grid (21st.dev #26645 design contract) ——— */}
      <section className="section" aria-labelledby="featuresH">
        <BentoFeatures />
        <div className="bento-foot-link">
          <Link className="link-btn" to="/arena">
            Custom text test →
          </Link>
        </div>
      </section>

      {/* ——— FAQ ——— */}
      <section className="section faq-section" aria-labelledby="faqH">
        <div className="section-head">
          <h2 id="faqH">Questions, answered</h2>
          <span className="aside">The things every aspirant asks before their first mock.</span>
        </div>
        <FaqAccordion items={FAQ_ITEMS} />
      </section>
    </div>
  );
}
