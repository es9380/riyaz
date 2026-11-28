import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import * as store from "core/store.js";
import * as stats from "core/stats.js";
import { setPendingStage } from "../state";
import PageHead from "../components/PageHead";
import SegmentedControl from "../components/SegmentedControl";
import { Icon } from "../components/Icon";

interface HistoryEntry {
  testId?: string;
  mode?: string;
  net?: number;
  acc?: number;
  words?: number;
  errs?: number;
  weakWords?: Record<string, number>;
  weakKeys?: Record<string, number>;
  mistakeDetail?: Array<{ exp?: string }>;
}

interface WarmupSubset {
  id: string;
  n: number;
  topic?: string;
  text: string;
}

interface WarmupSet {
  id: string;
  name: string;
  level: string;
  desc?: string;
  text: string;
  subsets?: WarmupSubset[];
}

interface DrillItem {
  id: string;
  name: string;
  desc?: string;
  text: string;
}

interface DrillPart {
  part: string;
  items: DrillItem[];
}

function weakWordCounts(hist: HistoryEntry[]): [string, number][] {
  const map: Record<string, number> = {};
  hist.slice(0, 12).forEach((h) => {
    const entries = Object.entries(h.weakWords || {});
    if (entries.length) {
      entries.forEach(([w, n]) => {
        map[w] = (map[w] || 0) + (n || 0);
      });
    } else if (Array.isArray(h.mistakeDetail)) {
      h.mistakeDetail.forEach((d) => {
        const raw = d && d.exp ? String(d.exp).trim() : "";
        if (!raw || raw === "(extra)") return;
        raw.split(/\s+/).forEach((w) => {
          if (w) map[w] = (map[w] || 0) + 1;
        });
      });
    }
  });
  return Object.entries(map).sort((a, b) => b[1] - a[1]);
}

function weakKeyList(hist: HistoryEntry[]) {
  let raw: unknown = null;
  try {
    raw = stats.weakKeys(hist);
  } catch {}
  if (Array.isArray(raw) && raw.length) {
    return raw.slice(0, 10).map((k: { key?: string; char?: string; count?: number; n?: number } | string) =>
      typeof k === "string"
        ? { key: k, count: null }
        : { key: k.key || k.char || "?", count: k.count ?? k.n ?? null }
    );
  }
  const map: Record<string, number> = {};
  hist.slice(0, 12).forEach((h) =>
    Object.entries(h.weakKeys || {}).forEach(([k, n]) => {
      map[k] = (map[k] || 0) + (n || 0);
    })
  );
  return Object.entries(map)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([key, count]) => ({ key, count }));
}

function buildBestByTest(hist: HistoryEntry[]) {
  const map: Record<string, { net: number; acc: number; mastered: boolean }> = {};
  for (const h of hist) {
    if (!h.testId) continue;
    const prev = map[h.testId];
    const accChar =
      h.words && h.words > 0
        ? ((h.words - (h.errs || 0)) / h.words) * 100
        : h.acc || 0;
    const mastered = h.mode === "drill" && accChar >= 98 && (h.words || 0) >= 10;
    if (!prev) {
      map[h.testId] = { net: h.net || 0, acc: h.acc || 0, mastered };
    } else {
      prev.net = Math.max(prev.net, h.net || 0);
      prev.acc = Math.max(prev.acc, h.acc || 0);
      prev.mastered = prev.mastered || mastered;
    }
  }
  return map;
}

function groupLevel(items: DrillItem[], diffMap: Record<string, string>) {
  if (!diffMap || !items.length) return "";
  const levels = new Set(items.map((d) => diffMap[d.id]).filter(Boolean));
  if (levels.size === 1) return [...levels][0];
  if (levels.size > 1) return "mixed";
  return "";
}

export default function Studio({ initialSection = "all" }: { initialSection?: "all" | "vocab" }) {
  const navigate = useNavigate();
  const [hist] = useState<HistoryEntry[]>(() => store.history());
  const [warmups, setWarmups] = useState<WarmupSet[] | null>(null);
  const [drills, setDrills] = useState<DrillPart[] | null>(null);
  const [diffMap, setDiffMap] = useState<Record<string, string>>({});
  const [sectionFilter, setSectionFilter] = useState<string>(initialSection);
  const [query, setQuery] = useState("");
  const [revDur, setRevDur] = useState(5);
  const [openBlocks, setOpenBlocks] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    setSectionFilter(initialSection);
  }, [initialSection]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([import("data/warmups.js"), import("data/drills.js")]).then(
      ([wuMod, drMod]) => {
        if (cancelled) return;
        setWarmups(wuMod.WARMUPS || []);
        setDrills(drMod.DRILLS || []);
        setDiffMap(drMod.DIFF || {});
      }
    );
    return () => {
      cancelled = true;
    };
  }, []);

  const weakWords = useMemo(() => weakWordCounts(hist), [hist]);
  const weakKeys = useMemo(() => weakKeyList(hist), [hist]);
  const bestByTest = useMemo(() => buildBestByTest(hist), [hist]);
  const revWords = weakWords.slice(0, 10);

  const totalDrills = useMemo(
    () => (drills ? drills.reduce((n, p) => n + p.items.length, 0) : 0),
    [drills]
  );
  const masteredCount = useMemo(
    () =>
      drills
        ? drills.reduce(
            (n, p) => n + p.items.filter((d) => bestByTest[d.id]?.mastered).length,
            0
          )
        : 0,
    [drills, bestByTest]
  );
  const masteryPct = totalDrills ? Math.round((masteredCount / totalDrills) * 100) : 0;

  const launch = (cfg: {
    mode: "revision" | "warmup" | "drill";
    title: string;
    text: string;
    durationMin: number;
    testId: string;
  }) => {
    setPendingStage({
      examId: "hcm",
      mode: cfg.mode,
      title: cfg.title,
      text: cfg.text,
      durationMin: cfg.durationMin,
      backspaceDefault: true,
      testId: cfg.testId,
    });
    navigate(`/play/${cfg.testId}`);
  };

  const toggleBlock = (key: string) => {
    setOpenBlocks((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const q = query.trim().toLowerCase();
  const forceExpand = !!q || sectionFilter === "vocab";
  const showWarmups = sectionFilter === "all" || sectionFilter === "warmups";
  const showDrills =
    sectionFilter === "all" || sectionFilter === "drills" || sectionFilter === "vocab";
  const vocabIndex = drills ? drills.findIndex((p) => /vocab/i.test(p.part)) : -1;

  const filteredWarmups = useMemo(() => {
    if (!warmups || !showWarmups) return [];
    return warmups
      .map((set) => {
        const setMatches =
          !q || `${set.name} ${set.desc || ""} ${set.level}`.toLowerCase().includes(q);
        const subs = (set.subsets || []).filter(
          (sub) => !q || setMatches || `subset ${sub.n} ${sub.topic || ""}`.toLowerCase().includes(q)
        );
        if (!setMatches && !subs.length) return null;
        return { set, subs };
      })
      .filter(Boolean) as Array<{ set: WarmupSet; subs: WarmupSubset[] }>;
  }, [warmups, showWarmups, q]);

  const filteredDrills = useMemo(() => {
    if (!drills || !showDrills) return [];
    return drills
      .map((part, idx) => {
        if (sectionFilter === "vocab" && vocabIndex >= 0 && idx !== vocabIndex) return null;
        const partMatches = !q || part.part.toLowerCase().includes(q);
        const items = part.items.filter(
          (d) => !q || partMatches || `${d.name} ${d.desc || ""}`.toLowerCase().includes(q)
        );
        if (!items.length) return null;
        return { part: part.part, idx, items };
      })
      .filter(Boolean) as Array<{ part: string; idx: number; items: DrillItem[] }>;
  }, [drills, showDrills, sectionFilter, vocabIndex, q]);

  const isVocab = initialSection === "vocab";

  return (
    <div className="studio-page">
      <PageHead
        icon={isVocab ? "book" : "keyboard"}
        kicker={isVocab ? "Exam Word Bank" : "Focused Practice"}
        title={isVocab ? "Vocabulary Drills" : "Drills & Warm-ups"}
        lede={
          isVocab
            ? "Most-common English words, government terms, and long-word chunks."
            : "Master weak words, warm-ups, finger patterns, and exam vocabulary."
        }
      />

      {revWords.length > 0 && (
        <section className="section" aria-labelledby="revH" style={{ marginTop: 22 }}>
          <div className="section-head">
            <h2 id="revH">
              <Icon name="bolt" size={18} /> Practise Your Mistakes
            </h2>
            <span className="aside">
              {revWords.length} weak word{revWords.length === 1 ? "" : "s"} queued
            </span>
          </div>
          <div className="rev-card">
            <div className="word-chips" aria-label="Weak words in your revision set">
              {revWords.map(([w, n]) => (
                <span key={w} className="word-chip">
                  {w}
                  <b>×{n}</b>
                </span>
              ))}
            </div>
            {weakKeys.length > 0 && (
              <div className="weak-keys" aria-label="Your weakest keys">
                {weakKeys.map((k) => (
                  <span key={k.key} className="key-chip">
                    {k.key === " " ? "space" : k.key}
                    {k.count != null && <b>×{k.count}</b>}
                  </span>
                ))}
              </div>
            )}
            <div className="rev-actions">
              <SegmentedControl
                options={[
                  { id: "3", label: "3m" },
                  { id: "5", label: "5m" },
                  { id: "10", label: "10m" },
                ]}
                value={String(revDur)}
                onChange={(v) => setRevDur(parseInt(v, 10) || 5)}
                layoutId="rev-dur-seg"
                ariaLabel="Revision duration"
              />
              <button
                className="btn btn-primary"
                type="button"
                onClick={() => {
                  const words = revWords.map(([w]) => w);
                  const rounds: string[] = [];
                  for (let r = 0; r < 5; r++) rounds.push(...words);
                  launch({
                    mode: "revision",
                    title: "Revision — your weak words",
                    text: rounds.join(" "),
                    durationMin: revDur,
                    testId: "revision-weak",
                  });
                }}
              >
                <Icon name="play" size={15} />
                <span>
                  Practise {revWords.length} Weak Word{revWords.length === 1 ? "" : "s"}
                </span>
              </button>
            </div>
          </div>
        </section>
      )}

      {!warmups || !drills ? (
        <p style={{ color: "var(--ink-3)", marginTop: 28 }}>Loading drills…</p>
      ) : (
        <>
          <div className="studio-mastery">
            <div className="sm-top">
              <span className="label">
                <Icon name="trophy" size={13} /> Drill Mastery (≥98% accuracy)
              </span>
              <span className="num">
                <strong>{masteredCount}</strong> / {totalDrills}
              </span>
            </div>
            <div className="mini-meter" aria-hidden="true">
              <i className="fill-ok" style={{ width: `${masteryPct}%` }} />
            </div>
          </div>

          <div className="mock-tools" style={{ marginTop: 18 }}>
            <SegmentedControl
              options={[
                { id: "all", label: "All" },
                { id: "warmups", label: `Warm-ups (${warmups.length})` },
                { id: "vocab", label: "Vocabulary" },
                { id: "drills", label: `Drills (${totalDrills})` },
              ]}
              value={sectionFilter}
              onChange={setSectionFilter}
              layoutId="studio-sec-seg"
              ariaLabel="Filter studio sections"
            />
            <input
              className="search-input"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search drills, sets or vocab…"
              aria-label="Search warm-ups or drills"
            />
          </div>

          {showWarmups && filteredWarmups.length > 0 && (
            <section className="section" aria-labelledby="wuH" style={{ marginTop: 26 }}>
              <div className="section-head">
                <h2 id="wuH">
                  <Icon name="flame" size={18} /> Warm-ups
                </h2>
                <span className="aside">
                  {filteredWarmups.length} sets · click to expand subsets
                </span>
              </div>

              <div className="acc-list">
                {filteredWarmups.map(({ set, subs }) => {
                  const key = `wu-${set.id}`;
                  const isOpen = forceExpand || openBlocks.has(key);
                  const best = bestByTest[set.id];
                  return (
                    <div key={key} className={`acc-block${isOpen ? " open" : ""}`}>
                      <div className="acc-head">
                        <button
                          type="button"
                          className="acc-toggle"
                          aria-expanded={isOpen}
                          onClick={() => toggleBlock(key)}
                        >
                          <motion.span
                            className="acc-chev"
                            aria-hidden="true"
                            animate={{ rotate: isOpen ? 90 : 0 }}
                            transition={{ duration: 0.2 }}
                          >
                            <Icon name="chevronRight" size={13} />
                          </motion.span>
                          <span className="acc-title-wrap">
                            <span className="acc-name">{set.name}</span>
                            {set.desc && <span className="acc-desc">{set.desc}</span>}
                          </span>
                          <span className="acc-meta">
                            {best && (
                              <span className="studio-score num">
                                {best.mastered && <span className="tick-ok">✓ Mastered · </span>}
                                {Math.round(best.net)} WPM
                              </span>
                            )}
                            <span className={`chip chip-${set.level}`}>{set.level}</span>
                            <span className="acc-count num">
                              {subs.length} subset{subs.length === 1 ? "" : "s"}
                            </span>
                          </span>
                        </button>
                        <button
                          className="btn acc-action"
                          type="button"
                          onClick={() =>
                            launch({
                              mode: "warmup",
                              title: set.name,
                              text: set.text,
                              durationMin: 15,
                              testId: set.id,
                            })
                          }
                        >
                          <Icon name="play" size={13} /> Full · 15m
                        </button>
                      </div>

                      <AnimatePresence initial={false}>
                        {isOpen && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.24, ease: [0.22, 0.9, 0.3, 1] }}
                            style={{ overflow: "hidden" }}
                          >
                            <div className="acc-rows">
                              {subs.map((sub) => {
                                const subBest = bestByTest[sub.id];
                                return (
                                  <button
                                    key={sub.id}
                                    type="button"
                                    className="item-row"
                                    onClick={() =>
                                      launch({
                                        mode: "warmup",
                                        title: `${set.name} — Subset ${sub.n}`,
                                        text: sub.text,
                                        durationMin: 5,
                                        testId: sub.id,
                                      })
                                    }
                                  >
                                    <span>
                                      <span className="ir-name">
                                        Subset {sub.n} — {sub.topic || "Practice"}
                                      </span>
                                      <span className="ir-desc" style={{ display: "block" }}>
                                        {sub.text.split(/\s+/).filter(Boolean).length} words
                                      </span>
                                    </span>
                                    <span style={{ display: "flex", gap: 10, alignItems: "center" }}>
                                      {subBest && (
                                        <span className="studio-score num">
                                          {Math.round(subBest.net)} WPM
                                        </span>
                                      )}
                                      <span className="mock-go">
                                        <Icon name="play" size={13} /> Start
                                      </span>
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {showDrills && (
            <section className="section" aria-labelledby="drillH" style={{ marginTop: 32 }}>
              <div className="section-head">
                <h2 id="drillH">
                  <Icon name="keyboard" size={18} />{" "}
                  {sectionFilter === "vocab" ? "Vocabulary Drills" : "Skill Drills"}
                </h2>
                <span className="aside">
                  {filteredDrills.reduce((n, p) => n + p.items.length, 0)} drills · 5 min each
                </span>
              </div>

              {filteredDrills.length === 0 ? (
                <div className="empty-note" style={{ marginTop: 16 }}>
                  <p>No matching drills.</p>
                </div>
              ) : (
                <div className="acc-list">
                  {filteredDrills.map((part) => {
                    const key = `drill-${part.idx}`;
                    const isOpen = forceExpand || openBlocks.has(key);
                    const lvl = groupLevel(part.items, diffMap);
                    const partMastered = part.items.filter(
                      (d) => bestByTest[d.id]?.mastered
                    ).length;
                    return (
                      <div key={key} className={`acc-block${isOpen ? " open" : ""}`}>
                        <div className="acc-head">
                          <button
                            type="button"
                            className="acc-toggle"
                            aria-expanded={isOpen}
                            onClick={() => toggleBlock(key)}
                          >
                            <motion.span
                              className="acc-chev"
                              aria-hidden="true"
                              animate={{ rotate: isOpen ? 90 : 0 }}
                              transition={{ duration: 0.2 }}
                            >
                              <Icon name="chevronRight" size={13} />
                            </motion.span>
                            <span className="acc-title-wrap">
                              <span className="acc-name">{part.part}</span>
                            </span>
                            <span className="acc-meta">
                              {partMastered > 0 && (
                                <span className="studio-score num">
                                  <span className="tick-ok">
                                    ✓ {partMastered}/{part.items.length}
                                  </span>
                                </span>
                              )}
                              {lvl && <span className={`chip chip-${lvl}`}>{lvl}</span>}
                              <span className="acc-count num">
                                {part.items.length} drill{part.items.length === 1 ? "" : "s"}
                              </span>
                            </span>
                          </button>
                        </div>

                        <AnimatePresence initial={false}>
                          {isOpen && (
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: "auto", opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              transition={{ duration: 0.24, ease: [0.22, 0.9, 0.3, 1] }}
                              style={{ overflow: "hidden" }}
                            >
                              <div className="acc-rows">
                                {part.items.map((d) => {
                                  const dBest = bestByTest[d.id];
                                  return (
                                    <button
                                      key={d.id}
                                      type="button"
                                      className="item-row"
                                      onClick={() =>
                                        launch({
                                          mode: "drill",
                                          title: d.name,
                                          text: d.text,
                                          durationMin: 5,
                                          testId: d.id,
                                        })
                                      }
                                    >
                                      <span>
                                        <span className="ir-name">{d.name}</span>
                                        {d.desc && (
                                          <span className="ir-desc" style={{ display: "block" }}>
                                            {d.desc}
                                          </span>
                                        )}
                                      </span>
                                      <span
                                        style={{
                                          display: "flex",
                                          gap: 10,
                                          alignItems: "center",
                                          flexWrap: "wrap",
                                          justifyContent: "flex-end",
                                        }}
                                      >
                                        {dBest && (
                                          <span className="studio-score num">
                                            {dBest.mastered && (
                                              <span className="tick-ok">✓ Mastered · </span>
                                            )}
                                            {Math.round(dBest.net)} WPM
                                          </span>
                                        )}
                                        {diffMap[d.id] && (
                                          <span className={`chip chip-${diffMap[d.id]}`}>
                                            {diffMap[d.id]}
                                          </span>
                                        )}
                                        <span className="mock-go">
                                          <Icon name="play" size={13} /> Start
                                        </span>
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
