import React, { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import * as sound from "core/sound.js";
import { esc } from "core/util.js";

const DEMO_LINES = [
  "The quick brown fox jumps over the lazy dog near the river bank.",
  "Accuracy first, then speed — clean typing earns the marks band.",
  "She sells fresh flowers at the market every Sunday morning.",
  "Practice a little every day and the speed takes care of itself.",
  "The committee approved the new plan after a long discussion.",
  "Good posture and relaxed fingers keep the rhythm steady.",
];

const NEIGHBOURS: Record<string, string> = {
  a: "sqwz", b: "vghn", c: "xdfv", d: "serfcx", e: "wsdr", f: "drtgcv", g: "ftyhvb",
  h: "gyujnb", i: "ujko", j: "huiknm", k: "jiolm", l: "kop", m: "njk", n: "bhjm",
  o: "iklp", p: "ol", q: "wa", r: "edft", s: "awedxz", t: "rfgy", u: "yhji",
  v: "cfgb", w: "qase", x: "zsdc", y: "tghu", z: "asx", " ": " ",
};

const MINI_ROWS = [
  ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"],
  ["A", "S", "D", "F", "G", "H", "J", "K", "L"],
  ["Z", "X", "C", "V", "B", "N", "M", "SPACE"],
];

interface PracticeSheetProps {
  examShort: string;
  durationMin: number;
  targetLabel: string;
  ruleLabel: string;
}

export default function PracticeSheet({
  examShort,
  durationMin,
  targetLabel,
  ruleLabel,
}: PracticeSheetProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const lineRef = useRef<HTMLParagraphElement>(null);
  const stateRef = useRef<HTMLSpanElement>(null);
  const hintRef = useRef<HTMLSpanElement>(null);
  const wpmRef = useRef<HTMLElement>(null);
  const accRef = useRef<HTMLElement>(null);
  const nextBtnRef = useRef<HTMLButtonElement>(null);

  const [surfaceMode, setSurfaceMode] = useState<"obsidian" | "paper">("obsidian");
  const [activeKey, setActiveKey] = useState<{ ch: string; ok: boolean } | null>(null);

  const onMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--sx", `${e.clientX - r.left}px`);
    el.style.setProperty("--sy", `${e.clientY - r.top}px`);
  };

  useEffect(() => {
    const body = bodyRef.current;
    const lineEl = lineRef.current;
    const stateEl = stateRef.current;
    const hintEl = hintRef.current;
    const wpmEl = wpmRef.current;
    const accEl = accRef.current;
    const nextBtn = nextBtnRef.current;
    if (!body || !lineEl) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let target = DEMO_LINES[0];
    let lineIdx = 0;
    let typed: { ch: string; ok: boolean }[] = [];
    let keys = 0;
    let errKeys = 0;
    let startedAt = performance.now();
    let cumChars = 0;
    let cumKeys = 0;
    let cumErrs = 0;
    let sessionStart = performance.now();
    let mode: "auto" | "user" = "auto";
    let timer: number | null = null;
    let idleTimer: number | null = null;
    let keyClearTimer: number | null = null;
    let alive = true;

    const flashKey = (ch: string, ok: boolean) => {
      const normalized = ch === " " ? "SPACE" : ch.toUpperCase();
      setActiveKey({ ch: normalized, ok });
      if (keyClearTimer) window.clearTimeout(keyClearTimer);
      keyClearTimer = window.setTimeout(() => {
        if (alive) setActiveKey(null);
      }, 160);
    };

    const syncNextBtn = () => {
      if (!nextBtn) return;
      const lineDone = mode === "user" && typed.length >= target.length;
      nextBtn.hidden = !lineDone;
      if (lineDone && hintEl) {
        hintEl.textContent = "Line complete — click Next line or press Enter to keep typing.";
      } else if (mode === "user" && hintEl) {
        hintEl.textContent = "Type the line. Click away to resume the demo.";
      }
    };

    const render = () => {
      let html = "";
      const words = target.split(" ");
      let pos = 0;
      words.forEach((word, wi) => {
        let inner = "";
        for (const ch of word) {
          const t = typed[pos];
          const cls = !t ? "c" : t.ok ? "c ok" : "c bad";
          if (pos === typed.length) inner += `<span class="demo-caret" aria-hidden="true"></span>`;
          inner += `<span class="${cls}">${esc(t ? t.ch : ch)}</span>`;
          pos++;
        }
        html += `<span class="w">${inner}</span>`;
        if (wi < words.length - 1) {
          const t = typed[pos];
          const cls = !t ? "c" : t.ok ? "c ok" : "c bad";
          if (pos === typed.length) html += `<span class="demo-caret" aria-hidden="true"></span>`;
          html += `<span class="${cls}"> </span>`;
          pos++;
        }
      });
      if (typed.length >= target.length) html += `<span class="demo-caret" aria-hidden="true"></span>`;
      lineEl.innerHTML = html;

      const totalTyped = mode === "user" ? cumChars + typed.length : typed.length;
      const totalKeys = mode === "user" ? cumKeys + keys : keys;
      const totalErr = mode === "user" ? cumErrs + errKeys : errKeys;
      const t0 = mode === "user" ? sessionStart : startedAt;
      const mins = Math.max((performance.now() - t0) / 60000, 0.05);
      const wpm = Math.round(totalTyped / 5 / mins);
      const acc = totalKeys ? Math.max(0, Math.round((1 - totalErr / totalKeys) * 100)) : 100;
      if (wpmEl) wpmEl.textContent = mode === "auto" || totalTyped ? String(Math.min(wpm, 95)) : "0";
      if (accEl) accEl.textContent = `${acc}%`;
      syncNextBtn();
    };

    const stopTimers = () => {
      if (timer) {
        window.clearTimeout(timer);
        timer = null;
      }
      if (idleTimer) {
        window.clearTimeout(idleTimer);
        idleTimer = null;
      }
    };

    const nextLine = (keepCumulative = false) => {
      if (keepCumulative) {
        cumChars += typed.length;
        cumKeys += keys;
        cumErrs += errKeys;
      } else {
        cumChars = 0;
        cumKeys = 0;
        cumErrs = 0;
        sessionStart = performance.now();
      }
      lineIdx = (lineIdx + 1) % DEMO_LINES.length;
      target = DEMO_LINES[lineIdx];
      typed = [];
      keys = 0;
      errKeys = 0;
      startedAt = performance.now();
      render();
    };

    const advanceUserLine = () => {
      if (mode !== "user") return;
      if (idleTimer) {
        window.clearTimeout(idleTimer);
        idleTimer = null;
      }
      nextLine(true);
      body.focus({ preventScroll: true });
    };

    const autoStep = () => {
      if (!alive || mode !== "auto") return;
      if (typed.length >= target.length) {
        timer = window.setTimeout(() => {
          nextLine(false);
          autoStep();
        }, 1500);
        return;
      }
      const want = target[typed.length];
      keys++;
      if (Math.random() < 0.05 && /[a-z ]/.test(want)) {
        const pool = NEIGHBOURS[want] || "e";
        const slip = pool[Math.floor(Math.random() * pool.length)];
        errKeys++;
        typed.push({ ch: slip, ok: false });
        flashKey(slip, false);
        render();
        timer = window.setTimeout(() => {
          if (!alive || mode !== "auto") return;
          if (Math.random() < 0.72) {
            typed.pop();
            render();
            timer = window.setTimeout(autoStep, 60 + Math.random() * 70);
          } else {
            autoStep();
          }
        }, 110 + Math.random() * 130);
        return;
      }
      typed.push({ ch: want, ok: true });
      flashKey(want, true);
      render();
      timer = window.setTimeout(autoStep, 52 + Math.random() * 78);
    };

    const takeOver = () => {
      if (mode === "user") return;
      mode = "user";
      stopTimers();
      typed = [];
      keys = 0;
      errKeys = 0;
      cumChars = 0;
      cumKeys = 0;
      cumErrs = 0;
      startedAt = performance.now();
      sessionStart = startedAt;
      render();
      if (stateEl) stateEl.textContent = "Your turn";
      if (hintEl) hintEl.textContent = "Type the line. Click away to resume the demo.";
      body.focus({ preventScroll: true });
    };

    const resume = () => {
      if (mode === "auto") return;
      mode = "auto";
      if (stateEl) stateEl.textContent = "Live demo";
      if (hintEl) hintEl.textContent = "Click the surface and type — hands control back after 12s idle.";
      nextLine(false);
      autoStep();
    };

    const onNextMouseDown = (e: MouseEvent) => e.preventDefault();
    const onNextClick = (e: MouseEvent) => {
      e.stopPropagation();
      advanceUserLine();
    };
    if (nextBtn) {
      nextBtn.addEventListener("mousedown", onNextMouseDown);
      nextBtn.addEventListener("click", onNextClick);
    }

    const onBodyClick = () => takeOver();
    const onBodyFocus = () => takeOver();
    const onBodyBlur = (e: FocusEvent) => {
      if (nextBtn && e.relatedTarget === nextBtn) return;
      stopTimers();
      idleTimer = window.setTimeout(() => {
        if (alive) resume();
      }, 12000);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === " ") e.preventDefault();
      if (mode !== "user") takeOver();
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "Escape") {
        body.blur();
        resume();
        return;
      }
      if (e.key === "Enter" && typed.length >= target.length) {
        e.preventDefault();
        advanceUserLine();
        return;
      }
      if (e.key === "Backspace") {
        e.preventDefault();
        typed.pop();
        render();
        return;
      }
      if (e.key.length === 1) {
        e.preventDefault();
        if (typed.length === 0) startedAt = performance.now();
        if (typed.length >= target.length) return;
        const ok = e.key === target[typed.length];
        keys++;
        if (!ok) errKeys++;
        typed.push({ ch: e.key, ok });
        flashKey(e.key, ok);
        sound.playKey(ok, e.key === " ");
        render();
      }
    };

    body.addEventListener("click", onBodyClick);
    body.addEventListener("focus", onBodyFocus);
    body.addEventListener("blur", onBodyBlur);
    body.addEventListener("keydown", onKeyDown);

    if (reduced) {
      for (let i = 0; i < 38 && i < target.length; i++) {
        typed.push({ ch: target[i], ok: true });
      }
      render();
      if (wpmEl) wpmEl.textContent = "42";
      if (accEl) accEl.textContent = "98%";
    } else {
      render();
      timer = window.setTimeout(autoStep, 320);
    }

    return () => {
      alive = false;
      stopTimers();
      if (keyClearTimer) window.clearTimeout(keyClearTimer);
      if (nextBtn) {
        nextBtn.removeEventListener("mousedown", onNextMouseDown);
        nextBtn.removeEventListener("click", onNextClick);
      }
      body.removeEventListener("click", onBodyClick);
      body.removeEventListener("focus", onBodyFocus);
      body.removeEventListener("blur", onBodyBlur);
      body.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  return (
    <motion.div
      ref={cardRef}
      className={`demo demo-${surfaceMode}`}
      aria-label="Live typing demo — interactive practice console"
      onMouseMove={onMouseMove}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, delay: 0.2, ease: [0.22, 0.9, 0.3, 1] }}
    >
      <div className="demo-border-beam" aria-hidden="true" />

      <div className="sheet-top">
        <span className="sheet-top-title">
          <span className="sheet-seal" aria-hidden="true" />
          {examShort} — Practice Console
        </span>

        <span className="sheet-top-fields" aria-hidden="true">
          <span>
            Time <b>{durationMin} min</b>
          </span>
          <span>
            Target <b>{targetLabel}</b>
          </span>
          <span>
            <b>{ruleLabel}</b>
          </span>
        </span>

        <div className="sheet-surface-toggle" role="group" aria-label="Demo surface theme">
          <button
            type="button"
            aria-pressed={surfaceMode === "obsidian"}
            onClick={() => setSurfaceMode("obsidian")}
          >
            Glass
          </button>
          <button
            type="button"
            aria-pressed={surfaceMode === "paper"}
            onClick={() => setSurfaceMode("paper")}
          >
            Paper
          </button>
        </div>
      </div>

      <div
        ref={bodyRef}
        className="demo-body"
        tabIndex={0}
        role="textbox"
        aria-label="Typing demo. Activate to type the line yourself."
      >
        <p ref={lineRef} className="demo-line" />
      </div>

      <div className="demo-kbd-strip" aria-hidden="true">
        {MINI_ROWS.map((row, ri) => (
          <div key={ri} className="demo-kbd-row">
            {row.map((k) => {
              const hit = activeKey && activeKey.ch === k;
              return (
                <span
                  key={k}
                  className={`demo-key${k === "SPACE" ? " wide" : ""}${
                    hit ? (activeKey.ok ? " hit-ok" : " hit-bad") : ""
                  }`}
                >
                  {k === "SPACE" ? "SPACE" : k}
                </span>
              );
            })}
          </div>
        ))}
      </div>

      <div className="sheet-foot">
        <span className="demo-state">
          <span className="pulse" aria-hidden="true" />
          <span ref={stateRef} className="demo-state-text">
            Live demo
          </span>
        </span>
        <span ref={hintRef} className="demo-hint">
          Click the surface and type — hands control back after 12s idle.
        </span>
        <button ref={nextBtnRef} className="demo-next-btn" type="button" hidden>
          Next line →
        </button>
        <span className="demo-hud" aria-hidden="true">
          <span className="dh">
            <span>Speed</span>
            <b ref={wpmRef} className="dh-wpm num">
              0
            </b>
            <span className="dh-u">WPM</span>
          </span>
          <span className="dh">
            <span>Accuracy</span>
            <b ref={accRef} className="dh-acc num">
              100%
            </b>
          </span>
        </span>
      </div>
    </motion.div>
  );
}
