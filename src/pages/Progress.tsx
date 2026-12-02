import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import * as store from "core/store.js";
import { specOf } from "data/examSpecs.js";
import { esc, fmtDate, qwertyHeatmapHtml } from "core/util.js";
import PageHead from "../components/PageHead";
import SegmentedControl from "../components/SegmentedControl";
import { Icon } from "../components/Icon";
import { parseAnyBackup } from "../cloud/backupCompat";
import { saveProfile, saveLessons, saveDrillsDone } from "../cloud/stores";

interface HistoryEntry {
  id: string;
  ts?: string;
  dateStr?: string;
  examId?: string;
  mode?: string;
  name?: string;
  net?: number;
  gross?: number;
  acc?: number;
  errs?: number;
  errorPct?: number;
  marks?: number;
  chars?: number;
  bs?: number;
  durSec?: number;
  qualified?: boolean | null;
  incomplete?: boolean;
  category?: string;
  verdict?: string;
  engine?: string;
  full?: number;
  half?: number;
  allowance?: number;
  breakdown?: { wrong?: number; skipped?: number; extra?: number };
  errCat?: Record<string, number>;
  weakKeys?: Record<string, number>;
  weakWords?: Record<string, number>;
  mistakeDetail?: Array<{ exp?: string; got?: string; st?: string; kind?: string }>;
}

const CAT_LABELS: Record<string, string> = {
  spelling: "Spelling / wrong word",
  capital: "Capitalisation",
  punct: "Punctuation",
  spacing: "Spacing",
  skipped: "Skipped",
  extra: "Extra",
  other: "Other",
};

function modeLabel(e: HistoryEntry): string {
  if (e.mode === "mock") return specOf(e.examId)?.short || "Mock";
  if (e.mode === "custom") return "Custom";
  if (e.mode === "drill") return "Drill";
  if (e.mode === "warmup") return "Warm-up";
  if (e.mode === "revision") return "Revision";
  return e.mode || "Test";
}

function matchesFilter(e: HistoryEntry, filter: string): boolean {
  if (filter === "all") return true;
  if (filter === "practice") {
    return e.mode === "drill" || e.mode === "warmup" || e.mode === "revision";
  }
  if (filter === "custom") return e.mode === "custom";
  return (
    (e.examId || "hcm") === filter &&
    e.mode !== "drill" &&
    e.mode !== "warmup" &&
    e.mode !== "revision"
  );
}

function trendVerdict(e: HistoryEntry): string {
  if (e.incomplete) return "Incomplete";
  if ((e.mode === "mock" || e.mode === "custom") && e.qualified != null) {
    return e.qualified ? "Qualified" : "Below bar";
  }
  return "";
}

function VerdictBadge({ entry }: { entry: HistoryEntry }) {
  if (entry.incomplete) return <span className="badge">Incomplete</span>;
  if (entry.mode !== "mock" && entry.mode !== "custom") return null;
  if (entry.qualified == null) return null;
  return entry.qualified ? (
    <span className="badge pass">Qualified</span>
  ) : (
    <span className="badge fail">Below bar</span>
  );
}

function TrendChart({ rows, targetWPM }: { rows: HistoryEntry[]; targetWPM: number }) {
  const hostRef = useRef<HTMLDivElement>(null);

  const html = useMemo(() => {
    const pts = rows.slice(0, 20).reverse();
    if (pts.length < 2) return "";
    const W = 680;
    const H = 132;
    const padL = 34;
    const padR = 16;
    const padT = 16;
    const padB = 24;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;
    const nets = pts.map((p) => Math.max(0, Math.round(p.net || 0)));
    const maxY = Math.max(40, targetWPM || 0, ...nets) + 5;
    const xAt = (i: number) => padL + (i / (pts.length - 1)) * innerW;
    const yAt = (v: number) => padT + innerH - (v / maxY) * innerH;
    const linePath = nets
      .map((v, i) => `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`)
      .join(" ");
    const areaPath = `${linePath} L${xAt(pts.length - 1).toFixed(1)},${(padT + innerH).toFixed(1)} L${padL},${(padT + innerH).toFixed(1)} Z`;

    return `
      <div class="trend-card" aria-label="Net WPM trend over recent attempts">
        <div class="trend-head">
          <span class="label">Net WPM trend · last ${pts.length}</span>
          <span class="trend-legend num">Latest ${nets[nets.length - 1]} WPM · Peak ${Math.max(...nets)} WPM</span>
        </div>
        <div class="trend-plot">
          <svg class="trend-svg" viewBox="0 0 ${W} ${H}" role="img" tabindex="0" aria-label="Line chart of net WPM across your last ${pts.length} attempts. Focus the chart and use the left and right arrow keys to inspect each attempt.">
            <defs>
              <linearGradient id="trendGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.28" />
                <stop offset="100%" stop-color="var(--accent)" stop-opacity="0" />
              </linearGradient>
            </defs>
            ${[0, Math.round(maxY / 2), maxY]
              .map(
                (v) => `
              <line x1="${padL}" y1="${yAt(v).toFixed(1)}" x2="${W - padR}" y2="${yAt(v).toFixed(1)}" stroke="var(--line)" stroke-width="1" />
              <text x="${padL - 6}" y="${(yAt(v) + 3.5).toFixed(1)}" text-anchor="end" fill="var(--ink-3)" font-size="10">${v}</text>`
              )
              .join("")}
            ${
              targetWPM
                ? `<line x1="${padL}" y1="${yAt(targetWPM).toFixed(1)}" x2="${W - padR}" y2="${yAt(targetWPM).toFixed(1)}" stroke="var(--ok)" stroke-width="1.2" stroke-dasharray="4 4" />
                   <text x="${W - padR}" y="${(yAt(targetWPM) - 5).toFixed(1)}" text-anchor="end" fill="var(--ok)" font-size="10">Target ${targetWPM}</text>`
                : ""
            }
            <path d="${areaPath}" fill="url(#trendGrad)" />
            <path d="${linePath}" fill="none" stroke="var(--accent)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
            <g class="trend-cross" aria-hidden="true">
              <line class="trend-cross-line" y1="${padT}" y2="${padT + innerH}" stroke="var(--line-strong)" stroke-width="1" />
              <circle class="trend-cross-dot" r="7.5" fill="none" stroke="var(--accent)" stroke-width="2" />
            </g>
            ${pts
              .map((p, i) => {
                const nm = p.name || "Test";
                const dt = p.dateStr || fmtDate(p.ts);
                const ac = Number(p.acc || 0).toFixed(1);
                return `
                <circle class="trend-pt" data-i="${i}" data-x="${xAt(i).toFixed(1)}" data-y="${yAt(nets[i]).toFixed(1)}" data-net="${nets[i]}" data-acc="${ac}" data-name="${esc(nm)}" data-date="${esc(dt)}" data-verdict="${esc(trendVerdict(p))}" cx="${xAt(i).toFixed(1)}" cy="${yAt(nets[i]).toFixed(1)}" r="3.6" fill="var(--bg-raise)" stroke="${p.qualified ? "var(--ok)" : "var(--accent)"}" stroke-width="2">
                  <title>${esc(nm)}: ${nets[i]} WPM (${ac}% acc)</title>
                </circle>`;
              })
              .join("")}
            <text x="${padL}" y="${H - 5}" fill="var(--ink-3)" font-size="10">Oldest</text>
            <text x="${W - padR}" y="${H - 5}" text-anchor="end" fill="var(--ink-3)" font-size="10">Newest</text>
          </svg>
          <div class="trend-readout num" role="status" hidden></div>
          <div class="trend-data">
            <table>
              <caption>Net WPM across your last ${pts.length} attempts, oldest to newest</caption>
              <thead><tr><th scope="col">Attempt</th><th scope="col">Date</th><th scope="col">Net WPM</th><th scope="col">Accuracy</th><th scope="col">Verdict</th></tr></thead>
              <tbody>
                ${pts
                  .map(
                    (p, i) =>
                      `<tr><td>${esc(p.name || "Test")}</td><td>${esc(p.dateStr || fmtDate(p.ts))}</td><td>${nets[i]}</td><td>${Number(p.acc || 0).toFixed(1)}%</td><td>${esc(trendVerdict(p))}</td></tr>`
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
        </div>
      </div>`;
  }, [rows, targetWPM]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    host.innerHTML = html;
    if (!html) return;

    const svg = host.querySelector<SVGSVGElement>(".trend-svg");
    const readout = host.querySelector<HTMLDivElement>(".trend-readout");
    const cross = host.querySelector<SVGGElement>(".trend-cross");
    if (!svg || !readout || !cross) return;
    const pts = Array.from(svg.querySelectorAll<SVGCircleElement>(".trend-pt"));
    if (pts.length < 2) return;
    const crossLine = cross.querySelector(".trend-cross-line");
    const crossDot = cross.querySelector(".trend-cross-dot");
    const vb = svg.viewBox?.baseVal;
    const W = vb?.width || 680;
    const H = vb?.height || 132;
    let active = -1;

    const show = (i: number) => {
      i = Math.max(0, Math.min(pts.length - 1, i));
      active = i;
      const pt = pts[i];
      const x = parseFloat(pt.dataset.x || "0");
      const y = parseFloat(pt.dataset.y || "0");
      pts.forEach((c, j) => {
        c.setAttribute("r", j === i ? "5.2" : "3.6");
        c.classList.toggle("is-active", j === i);
      });
      if (crossLine) {
        crossLine.setAttribute("x1", x.toFixed(1));
        crossLine.setAttribute("x2", x.toFixed(1));
      }
      if (crossDot) {
        crossDot.setAttribute("cx", x.toFixed(1));
        crossDot.setAttribute("cy", y.toFixed(1));
        crossDot.setAttribute("stroke", pt.getAttribute("stroke") || "var(--accent)");
      }
      cross.classList.add("on");

      const main = document.createElement("span");
      main.className = "trend-readout-main";
      main.textContent = `${pt.dataset.net} net WPM`;
      const verdict = pt.dataset.verdict || "";
      if (verdict) {
        const v = document.createElement("span");
        v.className =
          "trend-verdict" +
          (verdict === "Qualified" ? " pass" : verdict === "Below bar" ? " fail" : "");
        v.textContent = verdict;
        main.append(" ", v);
      }
      const sub = document.createElement("span");
      sub.className = "trend-readout-sub";
      sub.textContent = `${pt.dataset.name} · ${pt.dataset.date} · ${pt.dataset.acc}% acc`;
      readout.replaceChildren(main, sub);
      readout.style.left = `${(x / W) * 100}%`;
      readout.style.top = `${(y / H) * 100}%`;
      readout.classList.toggle("align-start", x / W < 0.22);
      readout.classList.toggle("align-end", x / W > 0.78);
      readout.classList.toggle("below", y / H < 0.38);
      readout.hidden = false;
    };

    const hide = () => {
      active = -1;
      cross.classList.remove("on");
      readout.hidden = true;
      pts.forEach((c) => {
        c.setAttribute("r", "3.6");
        c.classList.remove("is-active");
      });
    };

    const nearest = (clientX: number) => {
      const rect = svg.getBoundingClientRect();
      if (!rect.width) return -1;
      const vx = ((clientX - rect.left) / rect.width) * W;
      let best = 0;
      let bd = Infinity;
      pts.forEach((c, j) => {
        const d = Math.abs(parseFloat(c.dataset.x || "0") - vx);
        if (d < bd) {
          bd = d;
          best = j;
        }
      });
      return best;
    };

    const onMove = (e: PointerEvent) => {
      const i = nearest(e.clientX);
      if (i >= 0 && i !== active) show(i);
    };
    const onDown = (e: PointerEvent) => {
      const i = nearest(e.clientX);
      if (i < 0) return;
      show(i);
      try {
        svg.focus({ preventScroll: true });
      } catch {
        svg.focus();
      }
    };
    const onLeave = () => {
      if (document.activeElement !== svg) hide();
    };
    const onFocus = () => {
      if (active < 0) show(pts.length - 1);
    };
    const onKey = (e: KeyboardEvent) => {
      const last = pts.length - 1;
      let i: number | null = null;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        i = active < 0 ? last : Math.min(last, active + 1);
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        i = active < 0 ? last : Math.max(0, active - 1);
      } else if (e.key === "Home") i = 0;
      else if (e.key === "End") i = last;
      else if (e.key === "Escape") {
        hide();
        return;
      }
      if (i === null) return;
      e.preventDefault();
      show(i);
    };

    svg.addEventListener("pointermove", onMove);
    svg.addEventListener("pointerdown", onDown);
    svg.addEventListener("pointerleave", onLeave);
    svg.addEventListener("focus", onFocus);
    svg.addEventListener("blur", hide);
    svg.addEventListener("keydown", onKey);

    return () => {
      svg.removeEventListener("pointermove", onMove);
      svg.removeEventListener("pointerdown", onDown);
      svg.removeEventListener("pointerleave", onLeave);
      svg.removeEventListener("focus", onFocus);
      svg.removeEventListener("blur", hide);
      svg.removeEventListener("keydown", onKey);
    };
  }, [html]);

  return <div ref={hostRef} />;
}

function CalendarHeatmap({ rows }: { rows: HistoryEntry[] }) {
  const { cells, activeDays, totalChars } = useMemo(() => {
    const byDay = new Map<string, number>();
    let chars = 0;
    for (const r of rows) {
      chars += Number(r.chars || 0);
      const d = new Date(r.ts || r.dateStr || "");
      if (Number.isNaN(d.getTime())) continue;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      byDay.set(key, (byDay.get(key) || 0) + 1);
    }
    const now = new Date();
    const out: Array<{ key: string; lvl: number; today: boolean; title: string }> = [];
    let active = 0;
    for (let i = 29; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const cnt = byDay.get(key) || 0;
      if (cnt > 0) active++;
      const lvl = cnt === 0 ? 0 : cnt === 1 ? 1 : cnt <= 3 ? 2 : 3;
      const lbl = d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
      out.push({
        key,
        lvl,
        today: i === 0,
        title: `${lbl}: ${cnt} test${cnt === 1 ? "" : "s"}`,
      });
    }
    return { cells: out, activeDays: active, totalChars: chars };
  }, [rows]);

  return (
    <div className="cal-card">
      <div className="cal-head">
        <strong>Last 30 Days Consistency</strong>
        <span className="cal-meta">
          {activeDays} active day{activeDays === 1 ? "" : "s"} ·{" "}
          {totalChars.toLocaleString("en-IN")} total keystrokes
        </span>
      </div>
      <div className="cal-grid" role="img" aria-label="30-day practice activity heatmap">
        {cells.map((c) => (
          <span
            key={c.key}
            className={`cal-cell lvl-${c.lvl}${c.today ? " today" : ""}`}
            title={c.title}
          />
        ))}
      </div>
    </div>
  );
}

export default function Progress() {
  const [hist, setHist] = useState<HistoryEntry[]>(() =>
    [...store.history()].sort(
      (a, b) => new Date(b.ts || 0).getTime() - new Date(a.ts || 0).getTime()
    )
  );
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string>(() => hist[0]?.id || "");
  const [statusMsg, setStatusMsg] = useState("");
  const detailRef = useRef<HTMLDivElement>(null);

  const reloadHist = () => {
    const next = [...store.history()].sort(
      (a, b) => new Date(b.ts || 0).getTime() - new Date(a.ts || 0).getTime()
    );
    setHist(next);
    if (next.length) setSelectedId(next[0].id);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsedJson = JSON.parse(String(reader.result || ""));
        const parsed = parseAnyBackup(parsedJson);
        if (!parsed.ok) {
          setStatusMsg("That file is not valid TypeSetu JSON.");
          return;
        }
        if (parsed.kind === "old") {
          const res = store.importBackup({ version: 1, history: parsed.history });
          if (parsed.lessonBest) saveLessons(parsed.lessonBest);
          if (parsed.drillsDone) saveDrillsDone(parsed.drillsDone);
          if (parsed.profileName) saveProfile({ name: parsed.profileName });
          setStatusMsg(`Imported ${res.importedCount ?? 0} result(s).`);
          reloadHist();
          return;
        }
        const res = store.importBackup(parsed.data);
        if (!res.ok) {
          setStatusMsg(res.reason || "Could not import backup.");
          return;
        }
        setStatusMsg(`Imported ${res.importedCount ?? 0} result(s).`);
        reloadHist();
      } catch {
        setStatusMsg("That file is not valid TypeSetu JSON.");
      }
    };
    reader.readAsText(file);
  };

  const handleExport = () => {
    const data = store.exportBackup();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `typesetu-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
    setStatusMsg("Backup exported to your downloads folder.");
  };

  const handleClear = () => {
    if (!window.confirm("Clear all saved typing results on this device? This cannot be undone.")) {
      return;
    }
    store.clearHistory();
    reloadHist();
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return hist.filter((e) => {
      if (!matchesFilter(e, filter)) return false;
      if (q && !(e.name || "").toLowerCase().includes(q)) return false;
      return true;
    });
  }, [hist, filter, query]);

  if (!hist.length) {
    return (
      <div className="progress-page">
        <PageHead
          icon="chart"
          kicker="Practice History"
          title="Progress"
          lede="Your speed, accuracy, and exam verdicts on this device."
        />
        <div className="empty-note" style={{ marginTop: 24 }}>
          <p>
            <strong>Nothing recorded yet.</strong> Finish a mock or drill to start your history.
          </p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            <Link className="btn btn-primary" to="/arena">
              <Icon name="play" size={15} />
              <span>Go to Exams</span>
            </Link>
            <label className="btn" htmlFor="importBackupEmpty" style={{ cursor: "pointer" }}>
              <Icon name="upload" size={15} />
              <span>Import Backup</span>
            </label>
            <input
              id="importBackupEmpty"
              type="file"
              accept="application/json,.json"
              hidden
              onChange={handleImport}
            />
          </div>
          {statusMsg && (
            <p className="hint" role="status">
              {statusMsg}
            </p>
          )}
        </div>
      </div>
    );
  }

  const totalSec = filtered.reduce((s, h) => s + (h.durSec || 0), 0);
  const last10 = filtered.slice(0, 10);
  const avgNet = last10.length
    ? Math.round(last10.reduce((s, h) => s + (h.net || 0), 0) / last10.length)
    : 0;
  const avgAcc = last10.length
    ? (last10.reduce((s, h) => s + (h.acc || 0), 0) / last10.length).toFixed(1)
    : "0.0";
  const completeRows = filtered.filter((h) => !h.incomplete);
  const bestNet = completeRows.length
    ? Math.max(...completeRows.map((h) => Math.round(h.net || 0)))
    : 0;

  const spec = filter === "hcm" || filter === "chsl" || filter === "rrb" ? specOf(filter) : null;
  const activeEntry = filtered.find((h) => h.id === selectedId) || filtered[0] || null;

  return (
    <div className="progress-page">
      <PageHead
        icon="chart"
        kicker="Practice History"
        title="Progress"
        lede="Your speed trend, accuracy, and saved breakdowns."
      />

      <div className="mock-tools" style={{ marginTop: 20 }}>
        <SegmentedControl
          options={[
            { id: "all", label: "All" },
            { id: "hcm", label: "HCM" },
            { id: "chsl", label: "CHSL" },
            { id: "cgl", label: "CGL" },
            { id: "rrb", label: "RRB" },
            { id: "practice", label: "Drills" },
            { id: "custom", label: "Custom" },
          ]}
          value={filter}
          onChange={setFilter}
          layoutId="hist-filter-seg"
          ariaLabel="Filter history"
        />
        <input
          className="search-input"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search test…"
          aria-label="Search history"
        />
      </div>

      <div className="hub-spec" role="list" aria-label="Your totals">
        <div className="readout" role="listitem">
          <span className="tile-kicker">
            <Icon name="check" size={13} /> Tests
          </span>
          <span className="readout-value num">{filtered.length}</span>
        </div>
        <div className="readout" role="listitem">
          <span className="tile-kicker">
            <Icon name="clock" size={13} /> Time
          </span>
          <span className="readout-value num">
            {Math.floor(totalSec / 60)}
            <span className="unit">min</span>
          </span>
        </div>
        <div className="readout" role="listitem">
          <span className="tile-kicker">
            <Icon name="chart" size={13} /> Avg Speed
          </span>
          <span className="readout-value num">
            {avgNet}
            <span className="unit">WPM</span>
          </span>
          <span className="label">{avgAcc}% acc</span>
        </div>
        <div className="readout" role="listitem">
          <span className="tile-kicker">
            <Icon name="trophy" size={13} /> Best Net
          </span>
          <span className="readout-value num">
            {bestNet}
            <span className="unit">WPM</span>
          </span>
        </div>
      </div>

      <TrendChart rows={filtered} targetWPM={spec ? spec.targetWPM : 0} />
      <CalendarHeatmap rows={filtered} />

      <div ref={detailRef}>
        <AnimatePresence mode="wait">
          {activeEntry && (
            <motion.div
              key={activeEntry.id}
              className="detail-panel"
              aria-live="polite"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.2 }}
            >
              <DetailContent entry={activeEntry} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="hist-list" role="list" aria-label="Test history">
        {filtered.length === 0 ? (
          <div className="empty-note" style={{ marginTop: 16 }}>
            <p>No tests match that filter yet.</p>
          </div>
        ) : (
          filtered.map((e) => {
            const isSelected = activeEntry?.id === e.id;
            return (
              <button
                key={e.id}
                type="button"
                className="hist-row"
                role="listitem"
                aria-pressed={isSelected}
                onClick={() => {
                  setSelectedId(e.id);
                  detailRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
                }}
              >
                <span>
                  <span className="hist-name">{e.name || "Test"}</span>
                  <span className="hist-meta" style={{ display: "block" }}>
                    {modeLabel(e)} · {e.dateStr || fmtDate(e.ts)} ·{" "}
                    {Math.round(((e.durSec || 0) / 60) * 10) / 10} min
                  </span>
                </span>
                <VerdictBadge entry={e} />
                <span className="hist-nums">
                  <span className="hn-net num">{Math.round(e.net || 0)}</span>
                  <span className="hn-sub" style={{ display: "block" }}>
                    net · {Number(e.acc || 0).toFixed(1)}% acc
                    {!e.incomplete &&
                    e.marks != null &&
                    (e.mode === "mock" || e.mode === "custom") &&
                    e.examId === "hcm"
                      ? ` · ${e.marks}/25`
                      : ""}
                  </span>
                </span>
              </button>
            );
          })
        )}
      </div>

      <div className="progress-footer-actions">
        <button className="btn" type="button" onClick={handleExport}>
          <Icon name="download" size={15} />
          <span>Export Backup</span>
        </button>
        <label className="btn" htmlFor="importBackup" style={{ cursor: "pointer" }}>
          <Icon name="upload" size={15} />
          <span>Import Backup</span>
        </label>
        <input
          id="importBackup"
          type="file"
          accept="application/json,.json"
          hidden
          onChange={handleImport}
        />
        <span style={{ flex: 1 }} />
        <button className="btn btn-quiet" type="button" onClick={handleClear}>
          <Icon name="trash" size={15} />
          <span>Clear History</span>
        </button>
      </div>
      {statusMsg && (
        <p
          className="hint"
          role="status"
          style={{ marginTop: 8, color: "var(--ink-2)", fontSize: "var(--fs-small)" }}
        >
          {statusMsg}
        </p>
      )}
    </div>
  );
}

function DetailContent({ entry: e }: { entry: HistoryEntry }) {
  const cats = Object.entries(e.errCat || {}).filter(([, n]) => n > 0);
  const weakKeys = Object.entries(e.weakKeys || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);
  const weakWords = Object.entries(e.weakWords || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);
  const hasExBreakdown =
    e.engine === "E1" || e.engine === "E2" || e.full != null || e.half != null;
  const mistakeCount = e.errs ?? 0;
  const details = Array.isArray(e.mistakeDetail) ? e.mistakeDetail : [];
  const totalMistakesRecorded =
    cats.length > 0 ||
    mistakeCount > 0 ||
    (e.full || 0) > 0 ||
    (e.half || 0) > 0 ||
    details.length > 0;

  const bd = e.breakdown || {};
  const rowsEx = [
    e.full != null ? ["Full mistakes", e.full] : null,
    e.half != null ? ["Half mistakes", e.half] : null,
    bd.wrong ? ["Wrong / misspelled", bd.wrong] : null,
    bd.skipped ? ["Skipped words", bd.skipped] : null,
    bd.extra ? ["Extra words", bd.extra] : null,
    e.allowance != null
      ? [
          "Free 5% allowance",
          typeof e.allowance.toFixed === "function" ? e.allowance.toFixed(1) : e.allowance,
        ]
      : null,
  ].filter(Boolean) as Array<[string, string | number]>;

  return (
    <>
      <div className="detail-head">
        <div>
          <p className="label">Stored result</p>
          <h2 style={{ fontSize: "1.3rem", marginTop: 6 }}>{e.name || "Test"}</h2>
          <p style={{ color: "var(--ink-3)", fontSize: "var(--fs-small)", marginTop: 4 }}>
            {modeLabel(e)} · {e.dateStr || fmtDate(e.ts)}
            {e.category ? ` · ${e.category}` : ""}
            {e.verdict
              ? ` · ${e.verdict}`
              : e.qualified != null && (e.mode === "mock" || e.mode === "custom")
                ? ` · ${e.qualified ? "Qualified" : "Below the qualifying bar"}`
                : ""}
          </p>
        </div>
        <VerdictBadge entry={e} />
      </div>

      <div className="detail-grid">
        <div className="readout">
          <span className="readout-value num" style={{ fontSize: "1.7rem" }}>
            {Math.round(e.net || 0)}
          </span>
          <span className="label">Net WPM</span>
        </div>
        <div className="readout">
          <span className="readout-value num" style={{ fontSize: "1.7rem" }}>
            {Math.round(e.gross || 0)}
          </span>
          <span className="label">Gross WPM</span>
        </div>
        <div className="readout">
          <span className="readout-value num" style={{ fontSize: "1.7rem" }}>
            {Number(e.acc || 0).toFixed(1)}
            <span className="unit">%</span>
          </span>
          <span className="label">Accuracy</span>
        </div>
        <div className="readout">
          <span className="readout-value num" style={{ fontSize: "1.7rem" }}>
            {mistakeCount}
          </span>
          <span className="label">Mistakes</span>
        </div>
        {e.errorPct != null && (
          <div className="readout">
            <span className="readout-value num" style={{ fontSize: "1.7rem" }}>
              {e.errorPct}
              <span className="unit">%</span>
            </span>
            <span className="label">Error %</span>
          </div>
        )}
        {!e.incomplete && e.examId === "hcm" && e.marks != null && (
          <div className="readout">
            <span className="readout-value num" style={{ fontSize: "1.7rem" }}>
              {e.marks}
              <span className="unit">/25</span>
            </span>
            <span className="label">Marks</span>
          </div>
        )}
        <div className="readout">
          <span className="readout-value num" style={{ fontSize: "1.7rem" }}>
            {e.chars ?? 0}
          </span>
          <span className="label">Keystrokes</span>
        </div>
        <div className="readout">
          <span className="readout-value num" style={{ fontSize: "1.7rem" }}>
            {e.bs ?? 0}
          </span>
          <span className="label">Backspaces</span>
        </div>
        <div className="readout">
          <span className="readout-value num" style={{ fontSize: "1.7rem" }}>
            {Math.round((e.durSec || 0) / 6) / 10}
            <span className="unit">min</span>
          </span>
          <span className="label">Time used</span>
        </div>
      </div>

      {!totalMistakesRecorded ? (
        <p style={{ marginTop: 16, color: "var(--ok)", fontWeight: 600 }}>
          A clean sheet — no mistakes recorded.
        </p>
      ) : cats.length > 0 ? (
        <>
          <h3 style={{ fontSize: "var(--fs-h3)", marginTop: 20 }}>Where the mistakes were</h3>
          <table className="calc-table">
            <tbody>
              {cats.map(([k, n]) => (
                <tr key={k}>
                  <td>{CAT_LABELS[k] || k}</td>
                  <td>
                    <strong>{n}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : hasExBreakdown && rowsEx.length > 0 ? (
        <>
          <h3 style={{ fontSize: "var(--fs-h3)", marginTop: 20 }}>Mistake summary</h3>
          <table className="calc-table">
            <tbody>
              {rowsEx.map(([k, n]) => (
                <tr key={k}>
                  <td>{k}</td>
                  <td>
                    <strong>{n}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : null}

      {details.length > 0 && (
        <>
          <h3 style={{ fontSize: "var(--fs-h3)", marginTop: 20 }}>
            Mistakes ({details.length}
            {details.length >= 40 ? "+" : ""})
          </h3>
          <table className="mistake-table">
            <thead>
              <tr>
                <th>Passage</th>
                <th>You typed</th>
                <th>Kind</th>
              </tr>
            </thead>
            <tbody>
              {details.slice(0, 25).map((r, idx) => (
                <tr key={idx}>
                  <td>{r.exp || "—"}</td>
                  <td className="got">{r.got === "" ? "(skipped)" : r.got}</td>
                  <td>{r.st || r.kind || "full"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {weakWords.length > 0 && (
        <>
          <h3 style={{ fontSize: "var(--fs-h3)", marginTop: 20 }}>Words to revise</h3>
          <div className="word-chips">
            {weakWords.map(([w, n]) => (
              <span key={w} className="word-chip">
                {w}
                <b>×{n}</b>
              </span>
            ))}
          </div>
        </>
      )}

      {weakKeys.length > 0 && (
        <>
          <h3 style={{ fontSize: "var(--fs-h3)", marginTop: 20 }}>Weakest keys</h3>
          <div
            dangerouslySetInnerHTML={{
              __html: qwertyHeatmapHtml(e.weakKeys),
            }}
          />
          <div className="word-chips">
            {weakKeys.map(([k, n]) => (
              <span key={k} className="word-chip mono">
                {k === " " ? "space" : k}
                <b>×{n}</b>
              </span>
            ))}
          </div>
        </>
      )}
    </>
  );
}
