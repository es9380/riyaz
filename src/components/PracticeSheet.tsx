import React, { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import * as sound from "core/sound.js";
import { esc } from "core/util.js";

/* Live demo sheet — logic ported faithfully from the approved
   refined-v2 demo (itself adapted from the production mountDemo):
   - auto-types a passage while idle ("auto" mode)
   - a real user typing takes over ("user" mode): correct/incorrect
     character marking, live WPM + accuracy, cumulative across lines
   - 12s of no typing resumes the auto-demo
   - mobile: tapping the sheet focuses the hidden input so the
     keyboard opens, and each keystroke registers EXACTLY ONCE —
     focus is re-asserted after the browser's deferred native focus
     on touch, and the hidden input's keydown stops propagation so
     it is never also handled by the sheet body's keydown listener.
   Passages below are the demo's own passages, verbatim. */

const PASSAGES = [
  "I wake up early in the morning each day. I wash my face and brush my teeth first. Then I drink a glass of warm water slowly. I go for a short walk near my home. The fresh air makes me feel calm and fresh. I come back home and take a quick bath.",
  "There is a small park in our colony. It is close to my home and easy to reach. Green grass grows all over the park ground. Tall trees stand in a row along the path. Their shade keeps the park cool in summer days.",
  "Last week I went to the market with mother. The market is not far from our small home. We walked down the road in the cool morning. Many shops stood in a row on both sides. The shops were full of goods of all kinds.",
];

const NEIGHBOURS: Record<string, string> = {
  a: "sqwz", b: "vghn", c: "xdfv", d: "serfcx", e: "wsdr", f: "drtgcv", g: "ftyhvb",
  h: "gyujnb", i: "ujko", j: "huiknm", k: "jiolm", l: "kop", m: "njk", n: "bhjm",
  o: "iklp", p: "ol", q: "wa", r: "edft", s: "awedxz", t: "rfgy", u: "yhji",
  v: "cfgb", w: "qase", x: "zsdc", y: "tghu", z: "asx", " ": " ",
};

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
  const inputRef = useRef<HTMLInputElement>(null);
  const stateRef = useRef<HTMLSpanElement>(null);
  const hintRef = useRef<HTMLSpanElement>(null);
  const wpmRef = useRef<HTMLElement>(null);
  const accRef = useRef<HTMLElement>(null);
  const nextBtnRef = useRef<HTMLButtonElement>(null);

  const [surfaceMode, setSurfaceMode] = useState<"obsidian" | "paper">("obsidian");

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
    const input = inputRef.current;
    const stateEl = stateRef.current;
    const hintEl = hintRef.current;
    const wpmEl = wpmRef.current;
    const accEl = accRef.current;
    const nextBtn = nextBtnRef.current;
    if (!body || !lineEl || !input) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let lastPointerType = "";
    let target = PASSAGES[0];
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
    let alive = true;
    let lastKeyAt = 0;

    const syncNextBtn = () => {
      if (!nextBtn) return;
      const lineDone = mode === "user" && typed.length >= target.length;
      nextBtn.hidden = !lineDone;
      if (!hintEl) return;
      if (lineDone) {
        hintEl.textContent = "Line complete — click Next line or press Enter to keep typing.";
      } else if (mode === "user") {
        hintEl.textContent = "Type the line. The demo takes over again after 12s idle.";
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

    const nextLine = (keepCumulative: boolean) => {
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
      lineIdx = (lineIdx + 1) % PASSAGES.length;
      target = PASSAGES[lineIdx];
      typed = [];
      keys = 0;
      errKeys = 0;
      startedAt = performance.now();
      render();
    };

    /* ——— focus handling (demo-faithful) ——— */
    const isTouchInteraction = () =>
      lastPointerType === "touch" || window.matchMedia("(pointer: coarse)").matches;

    const applyFocus = () => {
      if (isTouchInteraction()) {
        input.focus({ preventScroll: true });
      } else {
        body.focus({ preventScroll: true });
      }
    };

    const focusTarget = () => {
      applyFocus();
      if (isTouchInteraction()) {
        /* Real taps: Chromium/WebKit apply their own native focus to the
           tapped sheet body after the click handler runs, overriding the
           input focus above. Re-assert it once the browser's deferred
           native focus settles. Fine-pointer/desktop interactions keep
           the single synchronous focus. */
        window.setTimeout(applyFocus, 60);
      }
    };

    const armIdle = () => {
      if (reduced) return;
      if (idleTimer) window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(resume, 12000);
    };

    const advanceUserLine = () => {
      if (mode !== "user") return;
      if (idleTimer) {
        window.clearTimeout(idleTimer);
        idleTimer = null;
      }
      nextLine(true);
      focusTarget();
      armIdle();
    };

    const autoStep = () => {
      if (!alive || mode !== "auto" || reduced) return;
      if (!document.body.contains(body)) {
        alive = false;
        return;
      }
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
      if (stateEl) stateEl.textContent = "Your turn";
      if (hintEl) hintEl.textContent = "Type the line. The demo takes over again after 12s idle.";
      render();
      focusTarget();
    };

    function resume() {
      if (mode === "auto") return;
      mode = "auto";
      if (stateEl) stateEl.textContent = "Live demo";
      if (hintEl) hintEl.textContent = "Watch it type — or click the sheet and type it yourself.";
      nextLine(false);
      autoStep();
    }

    const pressKey = (key: string) => {
      if (mode !== "user") return;
      if (key === "Backspace") {
        typed.pop();
        render();
        armIdle();
        return;
      }
      if (key.length !== 1) return;
      if (typed.length >= target.length) return;
      keys++;
      const ok = key === target[typed.length];
      if (!ok) errKeys++;
      typed.push({ ch: key, ok });
      sound.playKey(ok, key === " ");
      render();
      armIdle();
    };

    const handleKeydown = (e: KeyboardEvent) => {
      if (e.key === " ") e.preventDefault();
      if (mode !== "user") return;
      if (e.key === "Enter" && typed.length >= target.length) {
        e.preventDefault();
        advanceUserLine();
        return;
      }
      if (e.key === "Backspace") {
        e.preventDefault();
        pressKey("Backspace");
        return;
      }
      if (e.key.length !== 1 || e.metaKey || e.ctrlKey || e.altKey) return;
      e.preventDefault();
      lastKeyAt = performance.now();
      pressKey(e.key);
    };

    /* ——— listeners ——— */
    const onPointerDown = (e: PointerEvent) => {
      lastPointerType = e.pointerType || "";
    };
    document.addEventListener("pointerdown", onPointerDown, true);

    const onNextMouseDown = (e: MouseEvent) => e.preventDefault();
    const onNextClick = () => advanceUserLine();
    if (nextBtn) {
      nextBtn.addEventListener("mousedown", onNextMouseDown);
      nextBtn.addEventListener("click", onNextClick);
    }

    const onBodyClick = () => {
      takeOver();
      focusTarget();
    };
    const onFocus = () => takeOver();
    const onBodyKeydown = (e: KeyboardEvent) => handleKeydown(e);
    const onInputKeydown = (e: KeyboardEvent) => {
      /* stopPropagation: the keystroke must be handled exactly once —
         never again by the sheet body's keydown listener. */
      e.stopPropagation();
      handleKeydown(e);
    };
    /* Mobile keyboards that don't deliver usable keydown keys. The
       lastKeyAt guard drops the input event that follows a keydown
       we already handled, so a keystroke still registers once. */
    const onInput = (e: Event) => {
      const ie = e as InputEvent;
      if (performance.now() - lastKeyAt < 60) {
        input.value = "";
        return;
      }
      if (ie.inputType === "deleteContentBackward") {
        pressKey("Backspace");
      } else if (ie.data) {
        for (let i = 0; i < ie.data.length; i++) pressKey(ie.data[i]);
      }
      input.value = "";
    };
    const onBlur = () => {
      window.setTimeout(() => {
        if (
          document.activeElement !== body &&
          document.activeElement !== input &&
          document.activeElement !== nextBtn
        ) {
          if (timer) {
            window.clearTimeout(timer);
            timer = null;
          }
          armIdle();
        }
      }, 0);
    };

    body.addEventListener("click", onBodyClick);
    body.addEventListener("focus", onFocus);
    body.addEventListener("keydown", onBodyKeydown);
    body.addEventListener("blur", onBlur);
    input.addEventListener("focus", onFocus);
    input.addEventListener("keydown", onInputKeydown);
    input.addEventListener("input", onInput);
    input.addEventListener("blur", onBlur);

    if (reduced) {
      /* Static demo state under reduced motion: the full line typed
         cleanly, final metric values, typing still available. */
      typed = target.split("").map((ch) => ({ ch, ok: true }));
      keys = target.length;
      errKeys = 0;
      render();
      if (wpmEl) wpmEl.textContent = "38";
      if (accEl) accEl.textContent = "96%";
      if (hintEl)
        hintEl.textContent = "Static preview — reduced motion is on. You can still click and type.";
    } else {
      render();
      autoStep();
    }

    return () => {
      alive = false;
      stopTimers();
      document.removeEventListener("pointerdown", onPointerDown, true);
      if (nextBtn) {
        nextBtn.removeEventListener("mousedown", onNextMouseDown);
        nextBtn.removeEventListener("click", onNextClick);
      }
      body.removeEventListener("click", onBodyClick);
      body.removeEventListener("focus", onFocus);
      body.removeEventListener("keydown", onBodyKeydown);
      body.removeEventListener("blur", onBlur);
      input.removeEventListener("focus", onFocus);
      input.removeEventListener("keydown", onInputKeydown);
      input.removeEventListener("input", onInput);
      input.removeEventListener("blur", onBlur);
    };
  }, []);

  return (
    <motion.div
      ref={cardRef}
      className={`demo demo-sleek demo-${surfaceMode}`}
      aria-label="Live typing demo — interactive practice console"
      onMouseMove={onMouseMove}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.48, delay: 0.16, ease: [0.22, 0.9, 0.3, 1] }}
    >
      <div className="demo-border-beam" aria-hidden="true" />

      <div className="sheet-top">
        <span className="sheet-top-title">
          <span className="sheet-seal" aria-hidden="true" />
          {examShort} — Practice Sheet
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
        aria-label="Typing practice sheet — click and type"
      >
        <p ref={lineRef} className="demo-line" />
        <input
          ref={inputRef}
          className="demo-hidden-input"
          type="text"
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          aria-hidden="true"
          tabIndex={-1}
        />
      </div>

      <div className="sheet-foot">
        <span className="demo-state">
          <span className="pulse" aria-hidden="true" />
          <span ref={stateRef} className="demo-state-text">
            Live demo
          </span>
        </span>
        <span ref={hintRef} className="demo-hint">
          Watch it type — or click the sheet and type it yourself.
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
