import { serverTimestamp } from "firebase/firestore";
export const LEGACY_PLACEHOLDER_NAME = "Ekta";
export function newClientId(): string { return "r" + Date.now().toString(36) + Math.random().toString(36).slice(2, 9); }

export function entryTs(en: any): number { const t = Date.parse((en && (en.ts || en.d)) || ""); return isNaN(t) ? 0 : t; }
export function sortBestArr(arr: any[]): any[] {
  return (arr || []).map((en, i) => ({ en, i })).sort((a, b) => { const dt = entryTs(b.en) - entryTs(a.en); if (dt !== 0) return dt; return b.i - a.i; }).map((x) => x.en);
}

// Production-shaped entry: {clientId, ts, d, name, part, examId, testId, gross, net, acc, errs, marks, durSec, min, chars, words, errCat, weakKeys, weakWords, category, engine, full, half, errorPct, verdict, mistakeDetail, telemetry, ...}
// React entry: same but id instead of clientId, dateStr instead of d
export function prodToReactEntry(p: any): any {
  if (!p || typeof p !== "object") return p;
  const out: any = { ...p };
  out.id = p.clientId || p.id || newClientId();
  // backfill like production loadHist
  if (!out.id) out.id = newClientId();
  out.clientId = out.id;
  if (!p.ts) {
    const t = p.d ? Date.parse(p.d) : NaN;
    out.ts = isNaN(t) ? new Date().toISOString() : new Date(t).toISOString();
  }
  out.dateStr = p.d || p.dateStr || new Date(out.ts).toLocaleString("en-IN");
  // shared metric fields copied verbatim via spread; ensure canonical names exist
  out.examId = p.examId; out.name = p.name; out.testId = p.testId;
  return out;
}
export function reactToProdEntry(r: any): any {
  if (!r || typeof r !== "object") return r;
  const out: any = { ...r };
  out.clientId = r.id || r.clientId || newClientId();
  out.d = r.dateStr || r.d || new Date(r.ts || Date.now()).toLocaleString("en-IN");
  out.part = r.part ?? r.name;
  out.ts = r.ts;
  return out;
}

/* VERBATIM ports from production firebaseService.js (operating on production-shaped entries) */
export function entryToCloud(x: any): any {
  return {
    clientId: x.clientId, clientTime: x.ts || new Date().toISOString(), date: x.d, title: x.name,
    part: x.part || x.name, durationSec: x.durSec || ((x.min || 0) * 60), durationMin: x.min || 0,
    grossWPM: x.gross, netWPM: x.net, accuracy: x.acc, totalErrors: x.errs,
    errorBreakdown: x.errCat || { spelling: x.errs || 0, capital: 0, punct: 0, spacing: 0, other: 0 },
    marks: x.marks || 0, characters: x.chars || 0, words: x.words || 0, telemetry: x.telemetry || null,
    weakestKeys: x.weakKeys || {}, weakestWords: x.weakWords || {}, examId: x.examId || "", testId: x.testId || "",
    category: x.category || "", engine: x.engine || "", fullMistakes: x.full != null ? x.full : 0,
    halfMistakes: x.half != null ? x.half : 0, errorPct: x.errorPct != null ? x.errorPct : null,
    verdict: x.verdict || "", mistakeDetail: x.mistakeDetail || null, timestamp: serverTimestamp(),
  };
}
export function cloudToEntry(docSnap: { id: string; data: () => any }): any {
  const v = docSnap.data();
  const en: any = {
    clientId: v.clientId || docSnap.id, ts: v.clientTime || new Date().toISOString(),
    d: v.date || new Date(v.clientTime || Date.now()).toLocaleString("en-IN"), name: v.title || "Test",
    part: v.part || v.title || "", gross: v.grossWPM || 0, net: v.netWPM || 0, acc: v.accuracy || 0,
    errs: v.totalErrors || 0, marks: v.marks || 0, min: v.durationMin || Math.round((v.durationSec || 0) / 60) || 5,
    durSec: v.durationSec || 0, chars: v.characters || 0, words: v.words || 0, errCat: v.errorBreakdown || {},
    weakKeys: v.weakestKeys || {}, weakWords: v.weakestWords || {}, examId: v.examId || "", testId: v.testId || "",
    category: v.category || "", engine: v.engine || "", full: v.fullMistakes || 0, half: v.halfMistakes || 0,
    errorPct: v.errorPct != null ? v.errorPct : null, verdict: v.verdict || "", synced: true,
  };
  if (v.telemetry) en.telemetry = v.telemetry;
  if (v.mistakeDetail) en.mistakeDetail = v.mistakeDetail;
  return en;
}

/* revMergeEntry / revMergeBanks — verbatim ports from production core/forensics.js */
export function revMergeEntry(p: any, q: any): any {
  function stageOf(e: any) { return e.status === "mastered" ? 99 : e.stage; }
  function ndOf(e: any) { return e.nextDue || "9999-99-99"; }
  const base = stageOf(q) > stageOf(p) ? q : stageOf(p) > stageOf(q) ? p : (ndOf(q) > ndOf(p) ? q : p);
  const out = JSON.parse(JSON.stringify(base));
  out.countFull = Math.max(p.countFull || 0, q.countFull || 0);
  out.countHalf = Math.max(p.countHalf || 0, q.countHalf || 0);
  out.typed = {}; const tk: any = {}; Object.keys(p.typed || {}).forEach((k) => { tk[k] = 1; }); Object.keys(q.typed || {}).forEach((k) => { tk[k] = 1; });
  Object.keys(tk).forEach((k) => { out.typed[k] = Math.max((p.typed || {})[k] || 0, (q.typed || {})[k] || 0); });
  out.types = {}; const ty: any = {}; Object.keys(p.types || {}).forEach((k) => { ty[k] = 1; }); Object.keys(q.types || {}).forEach((k) => { ty[k] = 1; });
  Object.keys(ty).forEach((k) => { out.types[k] = Math.max((p.types || {})[k] || 0, (q.types || {})[k] || 0); });
  out.exams = []; (p.exams || []).concat(q.exams || []).forEach((x: any) => { if (out.exams.indexOf(x) < 0) out.exams.push(x); });
  out.firstSeen = (p.firstSeen || "") < (q.firstSeen || "") ? p.firstSeen : q.firstSeen;
  out.lastSeen = (p.lastSeen || "") > (q.lastSeen || "") ? p.lastSeen : q.lastSeen;
  return out;
}
export function revMergeBanks(a: any, b: any): any {
  const map: any = {}, order: string[] = [];
  [a, b].forEach((bk) => { (bk.words || []).forEach((e: any) => {
    if (!map[e.word]) { map[e.word] = JSON.parse(JSON.stringify(e)); order.push(e.word); }
    else map[e.word] = revMergeEntry(map[e.word], e);
  }); });
  return { words: order.map((k) => map[k]), updatedAt: new Date().toISOString() };
}
