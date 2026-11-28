import { useEffect, useState, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import * as store from "core/store.js";
import { Icon } from "./Icon";

export default function QuickSettings() {
  const [open, setOpen] = useState(false);
  const [goal, setGoal] = useState(() => store.goal());
  const [fontStep, setFontStep] = useState(() => store.fontStep());
  const [soundMode, setSoundMode] = useState(() => store.setting("sound") || "off");
  const [errHl, setErrHl] = useState(() => store.setting("errHl") !== false);
  const [zen, setZen] = useState(() => store.setting("zen") !== false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const syncFromStore = () => {
    setGoal(store.goal());
    setFontStep(store.fontStep());
    setSoundMode(store.setting("sound") || "off");
    setErrHl(store.setting("errHl") !== false);
    setZen(store.setting("zen") !== false);
  };

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (open && wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) setOpen(false);
    };
    const onPrefs = () => syncFromStore();

    document.addEventListener("click", onOutside);
    document.addEventListener("keydown", onKey);
    window.addEventListener("ts:prefs", onPrefs);
    return () => {
      document.removeEventListener("click", onOutside);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("ts:prefs", onPrefs);
    };
  }, [open]);

  const updateGoal = (next: number) => {
    store.setGoal(next);
    setGoal(store.goal());
    window.dispatchEvent(new CustomEvent("ts:prefs"));
  };

  const updateFont = (step: number) => {
    store.setFontStep(step);
    setFontStep(store.fontStep());
    window.dispatchEvent(new CustomEvent("ts:prefs"));
  };

  const updateSound = (mode: string) => {
    store.setting("sound", mode);
    setSoundMode(mode);
    window.dispatchEvent(new CustomEvent("ts:prefs"));
  };

  const updateErrHl = (checked: boolean) => {
    store.setting("errHl", checked);
    setErrHl(checked);
    window.dispatchEvent(new CustomEvent("ts:prefs"));
  };

  const updateZen = (checked: boolean) => {
    store.setting("zen", checked);
    setZen(checked);
    window.dispatchEvent(new CustomEvent("ts:prefs"));
  };

  return (
    <div className="prefs-wrap" ref={wrapRef}>
      <motion.button
        id="prefsToggle"
        type="button"
        className="icon-btn"
        aria-label="Quick settings"
        aria-expanded={open}
        aria-controls="prefsMenu"
        whileHover={{ scale: 1.07 }}
        whileTap={{ scale: 0.92 }}
        onClick={(e) => {
          e.stopPropagation();
          if (!open) syncFromStore();
          setOpen((v) => !v);
        }}
      >
        <Icon name="sliders" size={17} />
      </motion.button>

      <AnimatePresence>
        {open && (
          <motion.div
            id="prefsMenu"
            className="prefs-pop"
            role="dialog"
            aria-label="Practice preferences"
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.16, ease: [0.22, 0.9, 0.3, 1] }}
          >
            <p className="label" style={{ marginBottom: 10 }}>
              Preferences
            </p>
            <div className="pref-row">
              <span>Daily goal</span>
              <div className="stepper">
                <button
                  type="button"
                  aria-label="Decrease daily goal"
                  onClick={() => updateGoal(goal - 1)}
                >
                  −
                </button>
                <strong className="num">{goal}</strong>
                <button
                  type="button"
                  aria-label="Increase daily goal"
                  onClick={() => updateGoal(goal + 1)}
                >
                  +
                </button>
              </div>
            </div>

            <div className="pref-row">
              <span>Text size</span>
              <div className="mini-seg" role="group" aria-label="Default text size">
                {["S", "M", "L", "XL"].map((lbl, idx) => (
                  <button
                    key={lbl}
                    type="button"
                    aria-pressed={fontStep === idx}
                    onClick={() => updateFont(idx)}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <label className="pref-row pref-chk">
              <span>Live error colours</span>
              <input
                type="checkbox"
                checked={errHl}
                onChange={(e) => updateErrHl(e.target.checked)}
              />
            </label>

            <div className="pref-row">
              <span>Key sounds</span>
              <div className="mini-seg" role="group" aria-label="Keyboard sound profile">
                {[
                  ["off", "Off"],
                  ["mech", "Mech"],
                  ["type", "Type"],
                ].map(([val, lbl]) => (
                  <button
                    key={val}
                    type="button"
                    aria-pressed={soundMode === val}
                    onClick={() => updateSound(val)}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <label className="pref-row pref-chk">
              <span>Zen fade while typing</span>
              <input
                type="checkbox"
                checked={zen}
                onChange={(e) => updateZen(e.target.checked)}
              />
            </label>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
