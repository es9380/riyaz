import React, { useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import * as store from "core/store.js";
import PageHead from "../components/PageHead";
import SegmentedControl from "../components/SegmentedControl";
import { Icon } from "../components/Icon";
import { useAuth } from "../cloud/auth";
import { parseAnyBackup } from "../cloud/backupCompat";
import {
  loadProfile,
  saveProfile,
  saveLessons,
  saveDrillsDone,
} from "../cloud/stores";
import { clearBestFromCloud } from "../cloud/sync";
import { applyTheme, useTheme } from "../state";

const SYNC_LABELS: Record<string, string> = {
  local: "On this device only",
  syncing: "Syncing…",
  synced: "Synced",
  failed: "Sync failed — will retry",
  limited: "Sync limited — try again shortly",
};

const FONT_LABELS = ["S", "M", "L", "XL"];

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

export default function Menu() {
  const { user, name, syncState, signOut, saveName } = useAuth();
  const navigate = useNavigate();
  const [theme] = useTheme();

  const [histVersion, setHistVersion] = useState(0);
  const [nameDraft, setNameDraft] = useState("");
  const [nameEditing, setNameEditing] = useState(false);
  const [nameStatus, setNameStatus] = useState("");
  const [fontStep, setFontStepState] = useState(() => store.fontStep());
  const [goal, setGoalState] = useState(() => store.goal());
  const [backupStatus, setBackupStatus] = useState("");
  const [clearArmed, setClearArmed] = useState(false);
  const [clearStatus, setClearStatus] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const localProfileName = useMemo(() => loadProfile().name || "", [histVersion]);

  const stats = useMemo(() => {
    void histVersion;
    const hist: any[] = [...store.history()];
    const total = hist.length;
    const complete = hist.filter((h) => !h.incomplete);
    const bestNet = complete.length
      ? Math.max(...complete.map((h) => Math.round(h.net || 0)))
      : 0;
    const now = Date.now();
    const weekAgo = now - 7 * 24 * 60 * 60 * 1000;
    const thisWeek = hist.filter((h) => {
      const t = new Date(h.ts || 0).getTime();
      return Number.isFinite(t) && t >= weekAgo && t <= now;
    }).length;

    const days = new Set<string>();
    for (const h of hist) {
      const d = new Date(h.ts || "");
      if (!Number.isNaN(d.getTime())) days.add(dayKey(d));
    }
    let streak = 0;
    const cursor = new Date();
    if (!days.has(dayKey(cursor))) {
      cursor.setDate(cursor.getDate() - 1);
    }
    while (days.has(dayKey(cursor))) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    }
    return { total, bestNet, thisWeek, streak, hasHistory: total > 0 };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [histVersion]);

  const displayName = name || localProfileName || "";
  const avatarInitial = (displayName || user?.email || "?").trim().charAt(0).toUpperCase();

  const handleSaveName = async () => {
    const next = nameDraft.trim();
    if (!next) {
      setNameStatus("Enter your name.");
      return;
    }
    await saveName(next);
    setNameEditing(false);
    setNameStatus("Name saved.");
  };

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch {
      /* ignore */
    }
    navigate("/");
  };

  const updateTheme = (id: string) => {
    applyTheme(id === "light" ? "light" : "dark");
  };

  const updateFont = (step: number) => {
    store.setFontStep(step);
    setFontStepState(store.fontStep());
    window.dispatchEvent(new CustomEvent("ts:prefs"));
  };

  const updateGoal = (next: number) => {
    store.setGoal(next);
    setGoalState(store.goal());
    window.dispatchEvent(new CustomEvent("ts:prefs"));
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
    setBackupStatus("Backup exported to your downloads folder.");
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsedJson = JSON.parse(String(reader.result || ""));
        const parsed = parseAnyBackup(parsedJson);
        if (!parsed.ok) {
          setBackupStatus("That file is not a valid TypeSetu backup.");
          return;
        }
        if (parsed.kind === "new") {
          const res = store.importBackup(parsed.data);
          if (!res.ok) {
            setBackupStatus(res.reason || "Could not import backup.");
            return;
          }
          setBackupStatus(`Imported ${res.importedCount ?? 0} result(s).`);
        } else {
          const res = store.importBackup({ version: 1, history: parsed.history });
          if (parsed.lessonBest) saveLessons(parsed.lessonBest);
          if (parsed.drillsDone) saveDrillsDone(parsed.drillsDone);
          if (parsed.profileName) saveProfile({ name: parsed.profileName });
          const count = res?.importedCount ?? parsed.history?.length ?? 0;
          setBackupStatus(`Imported ${count} result(s) from an older backup.`);
        }
        setHistVersion((v) => v + 1);
      } catch {
        setBackupStatus("That file is not a valid TypeSetu backup.");
      }
    };
    reader.readAsText(file);
  };

  const handleClear = () => {
    if (!clearArmed) {
      setClearArmed(true);
      setClearStatus("");
      return;
    }
    store.clearHistory();
    saveLessons({});
    saveDrillsDone({});
    if (user) {
      void clearBestFromCloud();
    }
    setClearArmed(false);
    setClearStatus("History cleared.");
    setHistVersion((v) => v + 1);
  };

  return (
    <div className="menu-page">
      <PageHead
        icon="user"
        kicker="Account & Settings"
        title="Menu"
        lede="Your profile, practice summary, settings and backup."
      />

      {/* ——— Profile ——— */}
      <section className="menu-card" aria-labelledby="menuProfileHead">
        <h2 id="menuProfileHead" className="menu-card-title">
          Profile
        </h2>
        {user ? (
          <div className="profile-row">
            <span className="profile-avatar" aria-hidden="true">
              {avatarInitial}
            </span>
            <div className="profile-main">
              {nameEditing ? (
                <div className="name-edit">
                  <label className="sr-only" htmlFor="menuNameInput">
                    Your name
                  </label>
                  <input
                    id="menuNameInput"
                    type="text"
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    placeholder="Your name"
                    autoFocus
                  />
                  <button type="button" className="btn btn-primary" onClick={handleSaveName}>
                    Save
                  </button>
                  <button
                    type="button"
                    className="btn btn-quiet"
                    onClick={() => {
                      setNameEditing(false);
                      setNameStatus("");
                    }}
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <p className="profile-name">
                  {displayName || "Your name"}
                  <button
                    type="button"
                    className="text-btn"
                    onClick={() => {
                      setNameDraft(displayName);
                      setNameStatus("");
                      setNameEditing(true);
                    }}
                  >
                    Edit
                  </button>
                </p>
              )}
              {nameStatus && (
                <p className="menu-status" role="status" aria-live="polite">
                  {nameStatus}
                </p>
              )}
              <p className="profile-email">{user.email}</p>
              <p className="profile-sync" role="status">
                {SYNC_LABELS[syncState] || SYNC_LABELS.local}
              </p>
            </div>
            <button type="button" className="btn" onClick={handleSignOut}>
              Sign out
            </button>
          </div>
        ) : (
          <div className="profile-guest">
            <p className="profile-guest-text">
              Sign in to sync your practice across devices.
            </p>
            {localProfileName && (
              <p className="profile-email">On this device you are “{localProfileName}”.</p>
            )}
            <Link className="btn btn-primary" to="/signin">
              <span>Sign in</span>
              <Icon name="arrowRight" size={15} />
            </Link>
          </div>
        )}
      </section>

      {/* ——— Practice summary ——— */}
      <section className="menu-card" aria-labelledby="menuSummaryHead">
        <h2 id="menuSummaryHead" className="menu-card-title">
          Practice summary
        </h2>
        {stats.hasHistory ? (
          <div className="menu-stats" role="list" aria-label="Practice summary">
            <div className="menu-stat" role="listitem">
              <span className="menu-stat-label">Tests taken</span>
              <span className="menu-stat-value num">{stats.total}</span>
            </div>
            <div className="menu-stat" role="listitem">
              <span className="menu-stat-label">Best net WPM</span>
              <span className="menu-stat-value num">
                {stats.bestNet}
                <span className="menu-stat-unit">wpm</span>
              </span>
            </div>
            <div className="menu-stat" role="listitem">
              <span className="menu-stat-label">Tests this week</span>
              <span className="menu-stat-value num">{stats.thisWeek}</span>
            </div>
            <div className="menu-stat" role="listitem">
              <span className="menu-stat-label">Current streak</span>
              <span className="menu-stat-value num">
                {stats.streak}
                <span className="menu-stat-unit">{stats.streak === 1 ? "day" : "days"}</span>
              </span>
            </div>
          </div>
        ) : (
          <p className="menu-empty">No tests yet — your summary will appear here.</p>
        )}
      </section>

      {/* ——— Settings ——— */}
      <section className="menu-card" aria-labelledby="menuSettingsHead">
        <h2 id="menuSettingsHead" className="menu-card-title">
          Settings
        </h2>
        <div className="setting-row">
          <span className="setting-label">Theme</span>
          <SegmentedControl
            options={[
              { id: "light", label: "Light" },
              { id: "dark", label: "Dark" },
            ]}
            value={theme}
            onChange={updateTheme}
            layoutId="menu-theme-seg"
            ariaLabel="Theme"
          />
        </div>
        <div className="setting-row">
          <span className="setting-label">Text size</span>
          <SegmentedControl
            options={FONT_LABELS.map((lbl, idx) => ({ id: String(idx), label: lbl }))}
            value={String(fontStep)}
            onChange={(id) => updateFont(Number(id))}
            layoutId="menu-font-seg"
            ariaLabel="Text size"
          />
        </div>
        <div className="setting-row">
          <span className="setting-label">Daily goal</span>
          <div className="stepper">
            <button
              type="button"
              aria-label="Decrease daily goal"
              onClick={() => updateGoal(goal - 1)}
            >
              −
            </button>
            <strong className="num">{goal}</strong>
            <button
              type="button"
              aria-label="Increase daily goal"
              onClick={() => updateGoal(goal + 1)}
            >
              +
            </button>
          </div>
        </div>
      </section>

      {/* ——— Backup ——— */}
      <section className="menu-card" aria-labelledby="menuBackupHead">
        <h2 id="menuBackupHead" className="menu-card-title">
          Backup
        </h2>
        <p className="menu-card-sub">
          Export your results to a file, or import a backup — including backups from the
          older TypeSetu site.
        </p>
        <div className="menu-actions">
          <button type="button" className="btn" onClick={handleExport}>
            <Icon name="download" size={15} />
            <span>Export backup</span>
          </button>
          <label className="btn" htmlFor="menuImportBackup" style={{ cursor: "pointer" }}>
            <Icon name="upload" size={15} />
            <span>Import backup</span>
          </label>
          <input
            id="menuImportBackup"
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={handleImport}
          />
        </div>
        {backupStatus && (
          <p className="menu-status" role="status" aria-live="polite">
            {backupStatus}
          </p>
        )}
      </section>

      {/* ——— Danger zone ——— */}
      <section className="menu-card menu-danger" aria-labelledby="menuDangerHead">
        <h2 id="menuDangerHead" className="menu-card-title">
          Clear history
        </h2>
        <p className="menu-card-sub">This clears results saved on this device.</p>
        <div className="menu-actions">
          <button
            type="button"
            className={clearArmed ? "btn btn-danger-armed" : "btn"}
            onClick={handleClear}
          >
            <Icon name="trash" size={15} />
            <span>{clearArmed ? "Tap again to confirm clearing" : "Clear history"}</span>
          </button>
          {clearArmed && (
            <button
              type="button"
              className="btn btn-quiet"
              onClick={() => setClearArmed(false)}
            >
              Cancel
            </button>
          )}
        </div>
        {clearStatus && (
          <p className="menu-status" role="status" aria-live="polite">
            {clearStatus}
          </p>
        )}
      </section>

      {/* ——— About ——— */}
      <section className="menu-card" aria-labelledby="menuAboutHead">
        <h2 id="menuAboutHead" className="menu-card-title">
          About
        </h2>
        <p className="about-brand">
          TypeSetu <span className="about-version num">v4.0.0</span>
        </p>
        <p className="menu-card-sub">Roz ka riyaz. Pakki selection.</p>
        <p className="menu-card-sub">
          Results are saved on this device and synced to your account when you are signed
          in.
        </p>
      </section>
    </div>
  );
}
