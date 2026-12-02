import { prodToReactEntry, sortBestArr, revMergeBanks, LEGACY_PLACEHOLDER_NAME } from "./mappings";
import { readHistory, writeHistory, loadLessons, saveLessons, loadDrillsDone, saveDrillsDone, loadRevision, saveRevision, loadProfile, saveProfile, loadSettingsRaw, saveSettingsRaw, K_THEME } from "./stores";

const FLAG = "tsn_migrated_hcm_v1";
function parseKey(key: string, fallback: any) { try { const v = JSON.parse(localStorage.getItem(key) as string); return v == null ? fallback : v; } catch { return fallback; } }
function bestKey(en: any) { return [en.ts || "", en.gross || 0, en.net || 0, en.acc || 0, en.errs || 0].join("|"); }

export function runLocalMigration(): void {
  try {
    if (localStorage.getItem(FLAG) === "1") return;
    // History
    try {
      const old = parseKey("hcm_typing_history_v1", []);
      if (Array.isArray(old) && old.length) {
        const converted = old.map((x: any) => prodToReactEntry({ ...x }));
        const existing = readHistory();
        const byId = new Map(existing.map((x: any) => [x.id, x]));
        for (const c of converted) { if (!byId.has(c.id)) byId.set(c.id, c); }
        writeHistory([...byId.values()]);
      }
    } catch {}
    // Lessons
    try {
      const oldBest = parseKey("hcm_lesson_best10_v1", {});
      if (oldBest && typeof oldBest === "object" && !Array.isArray(oldBest)) {
        const cur = loadLessons(); let changed = false;
        for (const id of Object.keys(oldBest)) {
          const oldArr = Array.isArray(oldBest[id]) ? oldBest[id] : [];
          const curArr = Array.isArray(cur[id]) ? cur[id] : [];
          const seen = new Set<string>(); const merged: any[] = [];
          for (const en of [...curArr, ...oldArr]) { if (!en) continue; const k = bestKey(en); if (seen.has(k)) continue; seen.add(k); merged.push(en); }
          cur[id] = sortBestArr(merged).slice(0, 10); changed = true;
        }
        if (changed) saveLessons(cur);
      }
    } catch {}
    // Drills done
    try {
      const oldDone = parseKey("hcm_drills_done_v1", {});
      if (oldDone && typeof oldDone === "object" && !Array.isArray(oldDone)) {
        const cur = loadDrillsDone();
        for (const k of Object.keys(oldDone)) cur[k] = !!(cur[k] || oldDone[k]);
        saveDrillsDone(cur);
      }
    } catch {}
    // Revision
    try {
      const oldRev = parseKey("hcm_revision_v1", null);
      if (oldRev && Array.isArray(oldRev.words)) {
        const cur = loadRevision();
        if (!cur.words.length) saveRevision({ words: oldRev.words, updatedAt: oldRev.updatedAt || null });
        else if (oldRev.words.length) saveRevision(revMergeBanks(cur, { words: oldRev.words, updatedAt: oldRev.updatedAt || null }));
      }
    } catch {}
    // Settings / name / theme
    try {
      const s = parseKey("hcm_settings_v1", {});
      const settingsObj = s && typeof s === "object" && !Array.isArray(s) ? s : {};
      let name = "";
      if (typeof settingsObj.name === "string" && settingsObj.name.trim() && settingsObj.name.trim() !== LEGACY_PLACEHOLDER_NAME) name = settingsObj.name.trim();
      else if (typeof settingsObj.siteName === "string" && settingsObj.siteName.trim() && settingsObj.siteName.trim() !== LEGACY_PLACEHOLDER_NAME) name = settingsObj.siteName.trim();
      else { try { const raw = localStorage.getItem("hcm_profile_name_v1"); if (raw && raw.trim() && raw.trim() !== LEGACY_PLACEHOLDER_NAME) name = raw.trim(); } catch {} }
      if (name) { const prof = loadProfile(); if (!prof.name) saveProfile({ name }); }
      const tsnSettings = loadSettingsRaw(); let sChanged = false;
      if (typeof settingsObj.sound === "string" && !("sound" in tsnSettings)) { tsnSettings.sound = settingsObj.sound; sChanged = true; }
      if (typeof settingsObj.highlight === "boolean" && !("errHl" in tsnSettings)) { tsnSettings.errHl = settingsObj.highlight; sChanged = true; }
      if (sChanged) saveSettingsRaw(tsnSettings);
    } catch {}
    try {
      const t = localStorage.getItem("hcm_theme_v1");
      if ((t === "dark" || t === "light") && localStorage.getItem(K_THEME) == null) localStorage.setItem(K_THEME, JSON.stringify(t));
    } catch {}
    try { localStorage.setItem(FLAG, "1"); } catch {}
  } catch (e) { console.warn("Local migration failed", e); }
}
