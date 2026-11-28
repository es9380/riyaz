import { useEffect, useState, useCallback } from "react";

/* ——— Shared Exam Selection (tsn_exam_v1) ——— */
const EXAM_KEY = "tsn_exam_v1";

function readInitialExam(): string {
  try {
    const raw = localStorage.getItem(EXAM_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (typeof parsed === "string" && parsed) return parsed;
      } catch {
        localStorage.setItem(EXAM_KEY, JSON.stringify(raw));
        return raw;
      }
    }
  } catch {}
  return "hcm";
}

let currentExamId = readInitialExam();

export function getExamId(): string {
  return currentExamId;
}

export function setExamId(id: string) {
  if (!id || id === currentExamId) return;
  currentExamId = id;
  try {
    localStorage.setItem(EXAM_KEY, JSON.stringify(id));
  } catch {}
  window.dispatchEvent(new CustomEvent("ts:exam", { detail: { examId: id } }));
}

export function useExamId(): [string, (id: string) => void] {
  const [examId, setLocal] = useState<string>(currentExamId);
  useEffect(() => {
    const onChange = (e: Event) => {
      const detail = (e as CustomEvent<{ examId: string }>).detail;
      setLocal(detail?.examId || currentExamId);
    };
    window.addEventListener("ts:exam", onChange);
    return () => window.removeEventListener("ts:exam", onChange);
  }, []);
  const update = useCallback((id: string) => setExamId(id), []);
  return [examId, update];
}

/* ——— Theme State (tsn_theme_v1) ——— */
const THEME_KEY = "tsn_theme_v1";
export type ThemeMode = "dark" | "light";

export function currentTheme(): ThemeMode {
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

export function applyTheme(t: ThemeMode) {
  document.documentElement.dataset.theme = t;
  try {
    localStorage.setItem(THEME_KEY, JSON.stringify(t));
  } catch {}
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", t === "light" ? "#f3f4fb" : "#0a0b17");
  window.dispatchEvent(new CustomEvent("ts:theme", { detail: { theme: t } }));
}

export function useTheme(): [ThemeMode, () => void] {
  const [theme, setTheme] = useState<ThemeMode>(currentTheme);
  useEffect(() => {
    const onTheme = () => setTheme(currentTheme());
    window.addEventListener("ts:theme", onTheme);
    return () => window.removeEventListener("ts:theme", onTheme);
  }, []);
  const toggle = useCallback(() => {
    applyTheme(currentTheme() === "light" ? "dark" : "light");
  }, []);
  return [theme, toggle];
}

/* ——— Stage Launch Config Bridge ——— */
export interface StageConfig {
  examId: string;
  mode: "mock" | "custom" | "drill" | "warmup" | "revision";
  title: string;
  text: string;
  durationMin: number;
  backspaceDefault: boolean;
  testId?: string;
  onDone?: (entry: unknown) => void;
}

let pendingStage: StageConfig | null = null;

export function setPendingStage(cfg: StageConfig | null) {
  pendingStage = cfg;
}

export function getPendingStage(): StageConfig | null {
  return pendingStage;
}
