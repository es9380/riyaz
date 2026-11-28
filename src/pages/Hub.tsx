import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import { specOf } from "data/examSpecs.js";
import { COUNTS } from "data/counts.js";
import * as store from "core/store.js";
import { setPendingStage } from "../state";
import PageHead from "../components/PageHead";
import SegmentedControl from "../components/SegmentedControl";
import { Icon } from "../components/Icon";

interface MockItem {
  id: string;
  num: number;
  name: string;
  text: string;
  diff: string;
  topic?: string;
  isNew?: boolean;
}

function bestEntry(testId: string): { net: number; acc?: number; qualified: boolean | null } | null {
  try {
    const b = store.bestFor(testId) as {
      incomplete?: boolean;
      net?: number;
      acc?: number;
      qualified?: boolean | null;
    } | number | null;
    if (b && typeof b === "object" && !b.incomplete && b.net != null) {
      return { net: b.net, acc: b.acc, qualified: b.qualified ?? null };
    }
    if (typeof b === "number") return { net: b, qualified: null };
  } catch {}
  return null;
}

export default function Hub() {
  const { examId = "hcm" } = useParams();
  const navigate = useNavigate();
  const spec = specOf(examId);

  const [tests, setTests] = useState<MockItem[] | null>(null);
  const [diffFilter, setDiffFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [rulesOpen, setRulesOpen] = useState(false);
  const [faqOpen, setFaqOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setTests(null);
    import("data/exams.js").then(({ batchTests }) => {
      if (!cancelled) setTests(batchTests(examId));
    });
    return () => {
      cancelled = true;
    };
  }, [examId]);

  const hist = useMemo(() => store.history(), [examId]);
  const summary = useMemo(() => {
    const mine = hist.filter(
      (h: { examId?: string; mode?: string }) =>
        (examId === "hcm" ? !h.examId || h.examId === "hcm" : h.examId === examId) &&
        h.mode === "mock"
    );
    const complete = mine.filter((h: { incomplete?: boolean }) => !h.incomplete);
    const triedIds = new Set(complete.map((h: { testId?: string }) => h.testId).filter(Boolean));
    const best = complete.length
      ? Math.max(...complete.map((h: { net?: number }) => Math.round(h.net || 0)))
      : null;
    return { tried: triedIds.size, best };
  }, [hist, examId]);

  if (!spec) {
    return (
      <div className="empty-note">
        <p>
          <strong>Exam not found.</strong>
        </p>
        <Link className="btn" to="/arena">
          Back to Exams
        </Link>
      </div>
    );
  }

  const totalMocks = COUNTS.mocks[examId as keyof typeof COUNTS.mocks] || 0;
  const passLabel = spec.targetWPM
    ? `${spec.targetWPM} WPM`
    : spec.categories
      ? `≤${spec.categories[0].cap}% err`
      : "Pass";

  const startMock = (t: MockItem) => {
    setPendingStage({
      examId,
      mode: "mock",
      title: t.name,
      text: t.text,
      durationMin: spec.durationMin,
      backspaceDefault: spec.backspace,
      testId: t.id,
    });
    navigate(`/play/${t.id}`);
  };

  const untriedPool = (tests || []).filter((t) => !bestEntry(t.id));
  const nextUntried = untriedPool[0] || (tests ? tests[0] : null);

  const filtered = useMemo(() => {
    if (!tests) return [];
    const q = query.trim().toLowerCase();
    return tests.filter((t) => {
      if (diffFilter !== "all" && t.diff !== diffFilter) return false;
      const best = bestEntry(t.id);
      if (statusFilter === "untried" && best) return false;
      if (statusFilter === "tried" && !best) return false;
      if (q) {
        const hay = `${t.num} ${t.name} ${t.topic || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tests, diffFilter, statusFilter, query]);

  return (
    <div className="hub-page">
      <PageHead
        icon="trophy"
        kicker={spec.body}
        title={spec.name}
        lede={spec.posts}
        actions={
          <>
            <button
              className="btn btn-primary"
              type="button"
              disabled={!nextUntried}
              onClick={() => nextUntried && startMock(nextUntried)}
            >
              <Icon name="play" size={15} />
              <span>
                {!tests
                  ? "Loading…"
                  : untriedPool.length && nextUntried
                    ? `Next Mock (#${nextUntried.num})`
                    : nextUntried
                      ? `Retake #${nextUntried.num}`
                      : "Start"}
              </span>
            </button>
            <button
              className="btn"
              type="button"
              disabled={!tests?.length}
              onClick={() => {
                if (!tests?.length) return;
                const pool = untriedPool.length ? untriedPool : tests;
                const pick = pool[Math.floor(Math.random() * pool.length)];
                if (pick) startMock(pick);
              }}
            >
              <Icon name="shuffle" size={15} />
              <span>Random</span>
            </button>
          </>
        }
      />

      <div className="hub-spec" role="list" aria-label="Exam facts">
        <div className="readout" role="listitem">
          <span className="tile-kicker">
            <Icon name="clock" size={13} /> Time
          </span>
          <span className="readout-value num">
            {spec.durationMin}
            <span className="unit">min</span>
          </span>
        </div>
        <div className="readout" role="listitem">
          <span className="tile-kicker">
            <Icon name="target" size={13} /> Pass Bar
          </span>
          <span className="readout-value num" style={{ fontSize: "clamp(1.4rem,3vw,1.9rem)" }}>
            {passLabel}
          </span>
        </div>
        <div className="readout" role="listitem">
          <span className="tile-kicker">
            <Icon name="keyboard" size={13} /> Backspace
          </span>
          <span className="readout-value" style={{ fontSize: "1.5rem" }}>
            {spec.backspace ? "On" : "Off"}
          </span>
        </div>
        <div className="readout" role="listitem">
          <span className="tile-kicker">
            <Icon name="trophy" size={13} /> Your Progress
          </span>
          <span className="readout-value num">
            {summary.tried}
            <span className="er-total">/{totalMocks}</span>
          </span>
          <span className="label">
            {summary.best != null ? `Best ${summary.best} WPM` : "Not started"}
          </span>
        </div>
      </div>

      <div className="hub-drawers">
        {Array.isArray(spec.formula) && spec.formula.length > 0 && (
          <div className="info-drawer">
            <button
              type="button"
              className="info-drawer-btn"
              aria-expanded={rulesOpen}
              onClick={() => setRulesOpen((v) => !v)}
            >
              <Icon name="book" size={15} />
              <span>Scoring Rules</span>
              <motion.span
                className="drawer-chev"
                animate={{ rotate: rulesOpen ? 180 : 0 }}
                transition={{ duration: 0.2 }}
              >
                <Icon name="chevronDown" size={15} />
              </motion.span>
            </button>
            <AnimatePresence initial={false}>
              {rulesOpen && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.24, ease: [0.22, 0.9, 0.3, 1] }}
                  style={{ overflow: "hidden" }}
                >
                  <div className="drawer-body">
                    <ul className="formula-list">
                      {spec.formula.map((f: string) => (
                        <li key={f}>{f}</li>
                      ))}
                    </ul>
                    {spec.pibNote && <p className="drawer-note">{spec.pibNote}</p>}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {Array.isArray(spec.faq) && spec.faq.length > 0 && (
          <div className="info-drawer">
            <button
              type="button"
              className="info-drawer-btn"
              aria-expanded={faqOpen}
              onClick={() => setFaqOpen((v) => !v)}
            >
              <Icon name="alert" size={15} />
              <span>Common Questions ({spec.faq.length})</span>
              <motion.span
                className="drawer-chev"
                animate={{ rotate: faqOpen ? 180 : 0 }}
                transition={{ duration: 0.2 }}
              >
                <Icon name="chevronDown" size={15} />
              </motion.span>
            </button>
            <AnimatePresence initial={false}>
              {faqOpen && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.24, ease: [0.22, 0.9, 0.3, 1] }}
                  style={{ overflow: "hidden" }}
                >
                  <div className="drawer-body faq-compact">
                    {spec.faq.map(([q, a]) => (
                      <div className="faq-row" key={q}>
                        <p className="faq-q-inline">{q}</p>
                        <p className="faq-a-inline">{a}</p>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </div>

      <div className="mock-tools">
        <SegmentedControl
          options={[
            { id: "all", label: "All" },
            { id: "easy", label: "Easy" },
            { id: "medium", label: "Medium" },
            { id: "hard", label: "Hard" },
          ]}
          value={diffFilter}
          onChange={setDiffFilter}
          layoutId={`hub-diff-${examId}`}
          ariaLabel="Filter by difficulty"
        />

        <SegmentedControl
          options={[
            { id: "all", label: "All" },
            { id: "untried", label: "Not Attempted" },
            { id: "tried", label: "Attempted" },
          ]}
          value={statusFilter}
          onChange={setStatusFilter}
          layoutId={`hub-status-${examId}`}
          ariaLabel="Filter by status"
        />

        <input
          className="search-input"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search topic or #…"
          aria-label="Search mocks"
        />

        <span className="count-note" aria-live="polite">
          {tests ? `${filtered.length} of ${tests.length}` : "Loading…"}
        </span>
      </div>

      <div className="mock-list">
        {tests === null ? (
          <div className="empty-note" style={{ marginTop: 14 }}>
            <p>Loading mock passages…</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="empty-note" style={{ marginTop: 14 }}>
            <p>No matching mocks.</p>
          </div>
        ) : (
          filtered.map((t) => {
            const best = bestEntry(t.id);
            const wc = t.text.split(/\s+/).filter(Boolean).length;
            const bestSub = best
              ? `${best.acc != null ? `${Number(best.acc).toFixed(0)}% acc · ` : ""}${
                  best.qualified === true
                    ? "Qualified"
                    : best.qualified === false
                      ? "Below bar"
                      : "Best"
                }`
              : "Not Attempted";
            return (
              <button
                key={t.id}
                type="button"
                className="mock-row"
                onClick={() => startMock(t)}
              >
                <span className="mock-num num">{t.num}</span>
                <span className="mock-main">
                  <span className="mock-topic">{t.topic || t.name}</span>
                  <span className="mock-meta">
                    <span>{t.name}</span>
                    <span>{wc} words</span>
                    {t.isNew && <span className="chip">New</span>}
                  </span>
                </span>
                <span className="mock-best">
                  {best != null ? (
                    <>
                      <span className="mb-net num">
                        {Math.round(best.net)}{" "}
                        {best.qualified === true && (
                          <span className="tick" aria-label="Qualified">
                            ✓
                          </span>
                        )}
                      </span>
                      <span className="mb-label" style={{ display: "block" }}>
                        {bestSub}
                      </span>
                    </>
                  ) : (
                    <span className="mb-label">Not Attempted</span>
                  )}
                </span>
                <span className={`chip chip-${t.diff}`}>{t.diff}</span>
                <span className="mock-go">
                  <Icon name="play" size={13} /> Start
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
