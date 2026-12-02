export const K_HIST = "tsn_history_v1";
export const K_LESSONS = "tsn_lessons_v1";
export const K_DRILLS_DONE = "tsn_drills_done_v1";
export const K_REVISION = "tsn_revision_v1";
export const K_PROFILE = "tsn_profile_v1";
export const K_SETTINGS = "tsn_settings_v1";
export const K_THEME = "tsn_theme_v1";
export const ACCTNAME_CACHE_PREFIX = "hcm_acctname_v1:";

function parse(key: string, fallback: any) { try { const v = JSON.parse(localStorage.getItem(key) as string); return v == null ? fallback : v; } catch { return fallback; } }
function write(key: string, value: any) { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} }

export function readHistory(): any[] { const h = parse(K_HIST, []); return Array.isArray(h) ? h : []; }
export function writeHistory(h: any[]) {
  const sorted = [...(h || [])].sort((a, b) => new Date(b.ts || 0).getTime() - new Date(a.ts || 0).getTime()).slice(0, 500);
  write(K_HIST, sorted); return sorted;
}
export function loadLessons(): Record<string, any[]> { const v = parse(K_LESSONS, {}); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; }
export function saveLessons(m: Record<string, any[]>) { write(K_LESSONS, m || {}); }
export function loadDrillsDone(): Record<string, boolean> { const v = parse(K_DRILLS_DONE, {}); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; }
export function saveDrillsDone(m: Record<string, boolean>) { write(K_DRILLS_DONE, m || {}); }
export function loadRevision(): { words: any[]; updatedAt: string | null } { const b = parse(K_REVISION, null); if (b && Array.isArray(b.words)) return b; return { words: [], updatedAt: null }; }
export function saveRevision(b: { words: any[]; updatedAt: string | null }) { write(K_REVISION, b); }
export function loadProfile(): { name: string } { const v = parse(K_PROFILE, {}); return { name: typeof v?.name === "string" ? v.name : "" }; }
export function saveProfile(p: { name: string }) { write(K_PROFILE, p); }
export function loadSettingsRaw(): Record<string, any> { const v = parse(K_SETTINGS, {}); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; }
export function saveSettingsRaw(s: Record<string, any>) { write(K_SETTINGS, s); }

export function acctNameCacheGet(uid: string): string { try { if (!uid) return ""; return (localStorage.getItem(ACCTNAME_CACHE_PREFIX + uid) || "").trim(); } catch { return ""; } }
export function acctNameCacheSet(uid: string, name: string) { try { if (!uid) return; const n = (name || "").trim(); if (n) localStorage.setItem(ACCTNAME_CACHE_PREFIX + uid, n); else localStorage.removeItem(ACCTNAME_CACHE_PREFIX + uid); } catch {} }
