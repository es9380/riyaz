/* Shared drill-visibility rule (React layer).
 *
 * Part 4 · Vocabulary is hidden app-wide (archived, not deleted — the
 * data still lives in legacy data/drills.js). Studio's drill list, its
 * mastery total and the Home features tile count ALL derive from this
 * one filter so the numbers can never drift apart again. */

export function isVisibleDrillPart(partName: string): boolean {
  return !/vocab/i.test(partName);
}

export function visibleDrillParts<T extends { part: string }>(
  parts: readonly T[]
): T[] {
  return parts.filter((p) => isVisibleDrillPart(p.part));
}

export function visibleDrillCount(
  parts: readonly { part: string; items: readonly unknown[] }[]
): number {
  return visibleDrillParts(parts).reduce((n, p) => n + p.items.length, 0);
}
