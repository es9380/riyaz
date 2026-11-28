import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { EXAM_SPECS, specOf } from "data/examSpecs.js";
import { COUNTS } from "data/counts.js";
import * as store from "core/store.js";
import { useExamId, setPendingStage } from "../state";
import PageHead from "../components/PageHead";
import ExamCard from "../components/ExamCard";
import { Icon } from "../components/Icon";

interface HistoryEntry {
  examId?: string;
  mode?: string;
  incomplete?: boolean;
  testId?: string;
  qualified?: boolean;
  net?: number;
}

function examSummary(hist: HistoryEntry[], examId: string) {
  const mine = hist.filter(
    (h) => (examId === "hcm" ? !h.examId || h.examId === "hcm" : h.examId === examId) && h.mode === "mock"
  );
  const complete = mine.filter((h) => !h.incomplete);
  const triedIds = new Set(complete.map((h) => h.testId).filter(Boolean));
  const passedIds = new Set(
    complete.filter((h) => h.qualified).map((h) => h.testId).filter(Boolean)
  );
  const best = complete.length
    ? Math.max(...complete.map((h) => Math.round(h.net || 0)))
    : null;
  return { tried: triedIds.size, passed: passedIds.size, best };
}

export default function Arena() {
  const navigate = useNavigate();
  const [activeExam] = useExamId();
  const [hist] = useState<HistoryEntry[]>(() => store.history());

  const [passage, setPassage] = useState("");
  const [examId, setExamId] = useState(activeExam);
  const [duration, setDuration] = useState(10);
  const [title, setTitle] = useState("Custom test");
  const [errorMsg, setErrorMsg] = useState("");

  const clean = passage.replace(/\s+/g, " ").trim();
  const words = clean ? clean.split(/\s+/).filter(Boolean).length : 0;
  const spec = specOf(examId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (words < 10) {
      setErrorMsg("Need at least 10 words to score properly.");
      return;
    }
    const dur = Math.max(1, Math.min(30, duration || 10));
    const slug = `custom-${Date.now()}`;
    setPendingStage({
      examId,
      mode: "custom",
      title: title.trim() || "Custom test",
      text: clean,
      durationMin: dur,
      backspaceDefault: spec ? spec.backspace : true,
      testId: slug,
    });
    navigate(`/play/${slug}`);
  };

  return (
    <div className="arena-page">
      <PageHead
        icon="target"
        kicker="Real Exam Rules"
        title="Exams"
        lede="Pick an exam for real-rule mocks, or paste your own text below."
      />

      <div className="exam-grid" style={{ marginTop: 22 }}>
        {EXAM_SPECS.map((s, idx) => {
          const sum = examSummary(hist, s.id);
          const total = COUNTS.mocks[s.id as keyof typeof COUNTS.mocks] || 0;
          return (
            <ExamCard
              key={s.id}
              spec={s}
              index={idx}
              mocksTried={sum.tried}
              totalMocks={total}
              bestNet={sum.best}
              passedCount={sum.passed}
              showPosts
            />
          );
        })}
      </div>

      <section className="section" aria-labelledby="customH">
        <div className="section-head">
          <h2 id="customH">
            <Icon name="keyboard" size={18} /> Custom Text Test
          </h2>
          <span className="aside">Practise with any article or notes</span>
        </div>

        <form className="builder" onSubmit={handleSubmit} noValidate>
          <div className="field">
            <div className="field-top">
              <label htmlFor="ctText">Passage text</label>
              {clean.length > 0 && (
                <button
                  className="link-btn link-muted"
                  type="button"
                  onClick={() => {
                    setPassage("");
                    setErrorMsg("");
                  }}
                >
                  Clear text
                </button>
              )}
            </div>
            <textarea
              id="ctText"
              rows={6}
              spellCheck={false}
              value={passage}
              onChange={(e) => {
                setPassage(e.target.value);
                if (errorMsg) setErrorMsg("");
              }}
              placeholder="Paste or type any English passage (minimum 10 words)…"
            />
            <span className="hint num" style={errorMsg ? { color: "var(--bad)" } : undefined}>
              {errorMsg ||
                `${words} word${words === 1 ? "" : "s"} · ${clean.length.toLocaleString("en-IN")} keystrokes`}
            </span>
          </div>

          <div className="builder-grid">
            <div className="field">
              <label htmlFor="ctExam">Exam rules</label>
              <select
                id="ctExam"
                value={examId}
                onChange={(e) => setExamId(e.target.value)}
              >
                {EXAM_SPECS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.short}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="ctDur">Minutes</label>
              <div className="dur-row">
                <input
                  id="ctDur"
                  type="number"
                  min={1}
                  max={30}
                  value={duration}
                  inputMode="numeric"
                  onChange={(e) => setDuration(parseInt(e.target.value, 10) || 1)}
                />
                <div className="dur-presets" role="group" aria-label="Duration presets">
                  {[3, 5, 10, 15].map((m) => (
                    <button
                      key={m}
                      type="button"
                      className="chip-btn"
                      aria-pressed={duration === m}
                      onClick={() => setDuration(m)}
                    >
                      {m}m
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="field">
              <label htmlFor="ctTitle">Test name</label>
              <input
                id="ctTitle"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                autoComplete="off"
              />
            </div>
          </div>

          <div className="builder-foot">
            <button className="btn btn-primary" type="submit">
              <Icon name="play" size={15} />
              <span>Start Custom Test</span>
            </button>
            <span className="wc">
              {spec
                ? `${spec.short} · Backspace ${spec.backspace ? "On" : "Off"} · ${spec.errorAllowance}`
                : ""}
            </span>
          </div>
        </form>
      </section>
    </div>
  );
}
