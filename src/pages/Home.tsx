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
import ExamSpecPreview from "../components/ExamSpecPreview";
import SegmentedControl from "../components/SegmentedControl";
import BentoTile from "../components/BentoTile";
import GoalRing from "../components/GoalRing";
import WeekBars, { DayEntry } from "../components/WeekBars";
import ExamCard from "../components/ExamCard";
import FaqAccordion from "../components/FaqAccordion";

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
  let raw: Array<{ date?: Date; seconds?: number }> = [];
  try {
    raw = stats.typingTimeByDay(hist) || [];
  } catch {}
  if (raw.length) {
    return raw.slice(-7).map((d, i, arr) => {
      const date = d.date ? new Date(d.date) : new Date();
      return {
        label: date.toLocaleDateString("en-IN", { weekday: "short" }),
        full: date.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" }),
        minutes: Math.round((d.seconds || 0) / 60),
        today: i === arr.length - 1,
      };
    });
  }
  const out: DayEntry[] = [];
  const now = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const sec = hist
      .filter((h) => sameDay(h.ts, d))
      .reduce((s, h) => s + (h.durSec || (h.min || 0) * 60), 0);
    out.push({
      label: d.toLocaleDateString("en-IN", { weekday: "short" }),
      full: d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" }),
      minutes: Math.round(sec / 60),
      today: i === 0,
    });
  }
  return out;
}

function examBestStats(hist: HistoryEntry[], examId: string) {
  const mine = hist.filter(
    (h) => (examId === "hcm" ? !h.examId || h.examId === "hcm" : h.examId === examId) && h.mode === "mock"
  );
  const complete = mine.filter((h) => !h.incomplete);
  const triedIds = new Set(complete.map((h) => h.testId).filter(Boolean));
  const bestNet = complete.length
    ? Math.max(...complete.map((h) => Math.round(h.net || 0)))
    : null;
  return { mocksTried: triedIds.size, bestNet };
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
    q: "Is Riyaz really free?",
    a: "Yes. Core practice is completely free — full-length mocks, drills and vocabulary for every exam. Start right now as a guest: no sign-up, no payment.",
  },
  {
    q: "How is my score calculated?",
    a: "By each exam's official rules — the same formulas, mistake counts and exemptions the real test applies. Marks and qualification are stamped only when the full passage is typed or the full time runs out, exactly like the real exam.",
  },
  {
    q: "Which exams are covered?",
    a: "Delhi Police HCM typing is the flagship. Riyaz also covers SSC CHSL, SSC CGL DEST and RRB NTPC typing tests, plus focused drills and vocabulary — each hub follows its own official pattern, timing and marking.",
  },
  {
    q: "Do I need an account?",
    a: "No. Everything works immediately on your device, and your results, best scores and streaks save locally. Cloud sync is coming soon.",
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
  const totalMocks =
    COUNTS.mocks.hcm + COUNTS.mocks.chsl + COUNTS.mocks.cgl + COUNTS.mocks.rrb;
  const todayCount = hist.filter((h) => sameDay(h.ts, Date.now()) && !h.incomplete).length;
  const streak = calcStreak(hist);
  const days = buildDays(hist);
  const weekMin = days.reduce((s, d) => s + d.minutes, 0);
  const activeExamStats = examBestStats(hist, examId);
  const activeExamTotal = COUNTS.mocks[examId as keyof typeof COUNTS.mocks] || 0;

  let readyPct = 0;
  try {
    const r = stats.readiness(hist, examId);
    if (r && typeof r.pct === "number") readyPct = r.pct;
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
      {/* ——— Hero Split Showcase ——— */}
      <section ref={heroRef} className="hero-minimal">
        <ParticleGlobe hostRef={heroRef} />
        <div className="hero-grid">
          <div className="hero-left">
            <motion.span
              className="fact-pill"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.22, 0.9, 0.3, 1] }}
            >
              <Icon name="sparkle" size={14} />
              {totalMocks} Official Mocks · {COUNTS.drills} Drills · {COUNTS.warmups} Warm-ups
            </motion.span>

            <motion.h1
              className="hero-title"
              initial={{ opacity: 0, y: 16, filter: "blur(6px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              transition={{ duration: 0.6, delay: 0.06, ease: [0.22, 0.9, 0.3, 1] }}
            >
              Practice like it’s the real exam.
            </motion.h1>

            <motion.p
              className="hero-lede"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.12, ease: [0.22, 0.9, 0.3, 1] }}
            >
              Exam-true timers, word-aligned mistake scoring, and focused daily practice for
              Delhi Police HCM, SSC CHSL, CGL DEST &amp; RRB NTPC.
            </motion.p>

            <motion.div
              className="hero-ctas"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.18, ease: [0.22, 0.9, 0.3, 1] }}
            >
              <Link className="btn btn-primary btn-lg btn-sheen" to={`/hub/${examId}`}>
                <Icon name="play" size={15} />
                <span>Practise {spec.short}</span>
              </Link>
              <Link className="btn btn-lg" to="/studio">
                <Icon name="bolt" size={15} />
                <span>Quick Drills</span>
              </Link>
            </motion.div>

            <motion.div
              className="hero-switcher-wrap"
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
          </div>

          <ExamSpecPreview
            spec={spec}
            totalMocks={activeExamTotal}
            mocksTried={activeExamStats.mocksTried}
            bestNet={activeExamStats.bestNet}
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

        <div className="today-strip">
          <BentoTile
            kicker={
              <>
                <Icon name="check" size={14} /> Done today
              </>
            }
            value={todayCount}
            sublabel={streak ? `${streak}-day streak` : "Start today"}
            delay={0}
          />

          <GoalRing
            todayCount={todayCount}
            goal={goal}
            onDec={() => changeGoal(goal - 1)}
            onInc={() => changeGoal(goal + 1)}
            delay={0.05}
          />

          <BentoTile
            kicker={
              <>
                <Icon name="target" size={14} /> {spec.short}
              </>
            }
            value={readyPct}
            unit="%"
            valueClassName={`ready-${readyTier}`}
            sublabel={
              activeExamStats.bestNet != null
                ? `Best ${activeExamStats.bestNet} WPM`
                : "No mock yet"
            }
            delay={0.1}
          >
            <div className="mini-meter" aria-hidden="true">
              <i className={`fill-${readyTier}`} style={{ width: `${readyPct}%` }} />
            </div>
          </BentoTile>

          <WeekBars days={days} weekMin={weekMin} delay={0.15} />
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

      {/* ——— All 4 Exams (2x2 Bento Grid) ——— */}
      <section className="section" aria-labelledby="examsH">
        <div className="section-head">
          <h2 id="examsH">All 4 Exams</h2>
          <Link className="link-btn" to="/arena">
            Custom text test →
          </Link>
        </div>

        <div className="exam-grid">
          {EXAM_SPECS.map((s, idx) => {
            const st = examBestStats(hist, s.id);
            const total = COUNTS.mocks[s.id as keyof typeof COUNTS.mocks] || 0;
            return (
              <ExamCard
                key={s.id}
                spec={s}
                index={idx}
                mocksTried={st.mocksTried}
                totalMocks={total}
                bestNet={st.bestNet}
              />
            );
          })}
        </div>
      </section>

      {/* ——— FAQ ——— */}
      <section className="section faq-section" aria-labelledby="faqH">
        <div className="section-head">
          <h2 id="faqH">Questions, answered</h2>
        </div>
        <FaqAccordion items={FAQ_ITEMS} />
      </section>
    </div>
  );
}
