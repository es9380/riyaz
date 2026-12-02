import { collection, doc, getDoc, getDocs, setDoc, deleteDoc } from "firebase/firestore";
import { db } from "./firebase";
import { entryToCloud, cloudToEntry, prodToReactEntry, reactToProdEntry, sortBestArr, revMergeBanks } from "./mappings";
import { readHistory, writeHistory, loadLessons, saveLessons, loadRevision, saveRevision } from "./stores";
import { rateLimited } from "./rateLimit";
import { getCurrentUser, setSyncState } from "./session";

function bestKey(en: any) { return [en.ts || "", en.gross || 0, en.net || 0, en.acc || 0, en.errs || 0].join("|"); }
function emitHistory() { try { window.dispatchEvent(new CustomEvent("ts:history")); } catch {} }

export async function saveResultToCloud(reactEntry: any, isBackfill?: boolean): Promise<boolean> {
  const user = getCurrentUser(); if (!db || !user) return false;
  if (!isBackfill && rateLimited("cloudWrite")) { setSyncState("limited"); return false; }
  const prod = reactToProdEntry(reactEntry);
  try {
    await setDoc(doc(db, "users", user.uid, "results", prod.clientId), entryToCloud(prod), { merge: true });
    const h = readHistory(); let changed = false;
    h.forEach((x: any) => { if (x.id === reactEntry.id || x.id === prod.clientId) { x.synced = true; changed = true; } });
    if (changed) writeHistory(h);
    setSyncState("synced"); return true;
  } catch (e) { console.warn("Cloud save failed", e); return false; }
}

let mergeCloudBusyFor: string | null = null;
export async function mergeCloud(): Promise<boolean> {
  const user = getCurrentUser(); if (!db || !user) return false;
  if (mergeCloudBusyFor === user.uid) return false;
  mergeCloudBusyFor = user.uid; setSyncState("syncing");
  try {
    const snap = await getDocs(collection(db, "users", user.uid, "results"));
    const cloudEntries: any[] = []; snap.forEach((d) => cloudEntries.push(prodToReactEntry(cloudToEntry(d))));
    const local = readHistory();
    const byId: Record<string, any> = {}; cloudEntries.forEach((x) => { byId[x.id] = x; });
    const toUpload: any[] = [];
    local.forEach((x: any) => { if (!byId[x.id]) toUpload.push(x); });
    // cloud wins for shared ids (they are in byId, marked synced via cloudToEntry)
    const combinedMap = new Map<string, any>();
    cloudEntries.forEach((x) => combinedMap.set(x.id, x));
    toUpload.forEach((x) => combinedMap.set(x.id, { ...x, synced: false }));
    const combined = [...combinedMap.values()].sort((a, b) => new Date(b.ts).getTime() - new Date(a.ts).getTime());
    writeHistory(combined); emitHistory();
    await Promise.all(toUpload.slice(0, 200).map((x) => saveResultToCloud(x, true)));
    setSyncState("synced"); mergeCloudBusyFor = null; return true;
  } catch (e) { console.warn("Sync failed", e); mergeCloudBusyFor = null; setSyncState("failed"); return false; }
}

const CLOUD_BEST_COL = "lessons";
export async function saveBestToCloud(lessonId: string): Promise<boolean> {
  try {
    const user = getCurrentUser(); if (!db || !user || !lessonId) return false;
    if (rateLimited("cloudWrite")) return false;
    const map = loadLessons(); const arr = Array.isArray(map[lessonId]) ? sortBestArr(map[lessonId]).slice(0, 10) : [];
    await setDoc(doc(db, "users", user.uid, CLOUD_BEST_COL, lessonId), { entries: arr }, { merge: true }); return true;
  } catch (e) { console.warn("Cloud best save failed", e); return false; }
}
export async function mergeBestFromCloud(): Promise<boolean> {
  try {
    const user = getCurrentUser(); if (!db || !user) return false;
    const snap = await getDocs(collection(db, "users", user.uid, CLOUD_BEST_COL));
    const local = loadLessons(); let changed = false; const uploads: string[] = []; const cloudIds: Record<string, boolean> = {};
    snap.forEach((d) => {
      cloudIds[d.id] = true; const v = d.data() || {}; const carr = Array.isArray(v.entries) ? v.entries : []; const larr = Array.isArray(local[d.id]) ? local[d.id] : [];
      const seen: Record<string, boolean> = {}; const merged: any[] = [];
      carr.concat(larr).forEach((en: any) => { if (!en) return; const k = bestKey(en); if (seen[k]) return; seen[k] = true; merged.push(en); });
      const top = sortBestArr(merged).slice(0, 10);
      if (JSON.stringify(top) !== JSON.stringify(larr)) { local[d.id] = top; changed = true; if (JSON.stringify(top) !== JSON.stringify(carr)) uploads.push(d.id); }
    });
    Object.keys(local).forEach((id) => { if (!cloudIds[id]) uploads.push(id); });
    if (changed) saveLessons(local);
    await Promise.all(uploads.map((id) => saveBestToCloud(id)));
    return true;
  } catch (e) { console.warn("Cloud best merge failed", e); return false; }
}
export async function clearBestFromCloud(): Promise<boolean> {
  const user = getCurrentUser(); if (!db || !user) return false;
  try { const snap = await getDocs(collection(db, "users", user.uid, CLOUD_BEST_COL)); await Promise.all(snap.docs.map((d) => deleteDoc(doc(db!, "users", user.uid, CLOUD_BEST_COL, d.id)))); return true; } catch { return false; }
}
export async function writeRevisionCloud(bank: any): Promise<boolean> {
  const user = getCurrentUser(); if (!db || !user) return false;
  try { await setDoc(doc(db, "users", user.uid, "data", "revision"), { words: (bank.words || []).slice(0, 5000), updatedAt: bank.updatedAt || null }, { merge: true }); return true; } catch { return false; }
}
export async function readRevisionCloud(): Promise<any> {
  const user = getCurrentUser(); if (!db || !user) return null;
  try { const snap = await getDoc(doc(db, "users", user.uid, "data", "revision")); return snap.exists() ? snap.data() : null; } catch { return null; }
}
export async function revCloudSync(): Promise<boolean> {
  const user = getCurrentUser(); if (!user) return false;
  try {
    const cv = await readRevisionCloud(); const local = loadRevision();
    if (cv && Array.isArray(cv.words)) { const merged = revMergeBanks(local, { words: cv.words, updatedAt: cv.updatedAt || null }); saveRevision(merged); await writeRevisionCloud(merged); return true; }
    await writeRevisionCloud(local); return true;
  } catch { return false; }
}

let autoSyncStarted = false;
export function startAutoSync(getUser: () => unknown) {
  if (autoSyncStarted) return; autoSyncStarted = true;
  const run = () => { try { if (getUser()) mergeCloud(); } catch {} };
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") run(); });
  window.addEventListener("hashchange", run);
}
