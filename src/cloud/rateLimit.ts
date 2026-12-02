// Port of production core/rateLimit.js semantics (prefix ts_rl_v1:)
const PREFIX = "ts_rl_v1:";
const memory: Record<string, number[]> = {};
const timers: Record<string, any> = {};
function read(key: string): number[] {
  if (memory[key]) return memory[key];
  try { const v = JSON.parse(localStorage.getItem(PREFIX + key) || "[]"); return Array.isArray(v) ? v : []; } catch { return []; }
}
function write(key: string, arr: number[]) { memory[key] = arr; try { localStorage.setItem(PREFIX + key, JSON.stringify(arr)); } catch {} }
export const RateLimit = {
  attempt(key: string, limit: number, windowMs: number) {
    const now = Date.now();
    const arr = read(key).filter((t) => now - t < windowMs);
    if (arr.length >= limit) { write(key, arr); return { ok: false, retryIn: Math.max(1, Math.ceil((arr[0] + windowMs - now) / 1000)) }; }
    arr.push(now); write(key, arr); return { ok: true, retryIn: 0 };
  },
  reset(key: string) { delete memory[key]; try { localStorage.removeItem(PREFIX + key); } catch {} },
  debounce(key: string, waitMs: number, fn: () => void) { if (timers[key]) clearTimeout(timers[key]); timers[key] = setTimeout(() => { delete timers[key]; fn(); }, waitMs); },
  waitText(sec: number) { if (sec >= 60) { const m = Math.ceil(sec / 60); return m + " minute" + (m === 1 ? "" : "s"); } return sec + " second" + (sec === 1 ? "" : "s"); },
};
export const RATE_LIMITS = {
  login: { limit: 5, windowMs: 5 * 60 * 1000 },
  signup: { limit: 5, windowMs: 60 * 60 * 1000 },
  passwordReset: { limit: 3, windowMs: 15 * 60 * 1000 },
  cloudWrite: { limit: 60, windowMs: 10 * 60 * 1000 },
} as const;
export function rateLimited(name: keyof typeof RATE_LIMITS): string | null {
  const cfg = RATE_LIMITS[name]; const r = RateLimit.attempt(name, cfg.limit, cfg.windowMs);
  return r.ok ? null : "Too many attempts. Please wait " + RateLimit.waitText(r.retryIn) + " and try again.";
}
