import { prodToReactEntry, sortBestArr, LEGACY_PLACEHOLDER_NAME } from "./mappings";

export function parseAnyBackup(data: unknown): any {
  if (!data || typeof data !== "object") return { ok: false };
  const d: any = data as any;
  const hasClientId = Array.isArray(d.history) && d.history.some((x: any) => x && typeof x === "object" && "clientId" in x);
  const isOld = typeof d.app === "string" || ("drillsDone" in d) || ("lessonBest" in d) || hasClientId;
  if (isOld) {
    if (!Array.isArray(d.history)) return { ok: false };
    const history = d.history.map((x: any) => prodToReactEntry({ ...x }));
    let lessonBest: Record<string, any[]> | undefined;
    if (d.lessonBest && typeof d.lessonBest === "object" && !Array.isArray(d.lessonBest)) {
      lessonBest = {}; Object.keys(d.lessonBest).forEach((k) => { const a = Array.isArray(d.lessonBest[k]) ? d.lessonBest[k] : []; lessonBest![k] = sortBestArr(a).slice(0, 10); });
    }
    const rawName = typeof d.profileName === "string" ? d.profileName.trim() : "";
    const profileName = rawName && rawName !== LEGACY_PLACEHOLDER_NAME ? rawName : "";
    return { kind: "old", ok: true, history, drillsDone: d.drillsDone, lessonBest, profileName, settings: d.settings && typeof d.settings === "object" ? { autoSubmit: d.settings.autoSubmit, highlight: d.settings.highlight, name: d.settings.name } : undefined };
  }
  if (d.version != null && Array.isArray(d.history)) return { kind: "new", ok: true, data };
  return { ok: false };
}
