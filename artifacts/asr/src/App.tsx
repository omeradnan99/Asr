import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react";
import { Today } from "./screens/Today";
import { Plan } from "./screens/Plan";
import { Perspective } from "./screens/Perspective";
import { Refine } from "./screens/Refine";
import { Atmosphere } from "./components/Atmosphere";
import { CommitmentSheet } from "./components/CommitmentSheet";
import { PreferencesSheet } from "./components/PreferencesSheet";
import { applyPrayerTimesToSchedule, calculatePrayerTimes } from "./engine/prayers";
import type { QuizAnswers } from "./engine/quiz";
import { getBrowserStorage, loadState, resetState, saveState, type AppState } from "./store";
import type { Commitment, Settings } from "./engine/types";
import { useNowMinutes } from "./hooks";
import { anchorsFor, skyBackgroundVars, skyPhase } from "./sky";

type View = "today" | "plan" | "perspective" | "refine";
const TABS: { id: "today" | "plan" | "perspective"; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "plan", label: "Plan" },
  { id: "perspective", label: "Perspective" },
];

function viewFromHash(): View {
  const h = window.location.hash.replace("#", "");
  return (["today", "plan", "perspective", "refine"] as View[]).includes(h as View) ? (h as View) : "today";
}

export default function App() {
  const storage = getBrowserStorage();
  const [state, setState] = useState<AppState>(() => loadState(storage));
  const [storageOk, setStorageOk] = useState(true);
  const [view, setViewState] = useState<View>(viewFromHash);
  const now = useNowMinutes();
  const anchors = useMemo(
    () => anchorsFor(state.settings, state.commitments),
    [state.settings, state.commitments],
  );
  // The background follows the real sky: re-tinted every five minutes, always dark.
  const skyMinute = Math.floor(now / 5) * 5;
  const skyStyle = useMemo(() => skyBackgroundVars(skyMinute, anchors) as CSSProperties, [skyMinute, anchors]);
  const phase = skyPhase(skyMinute, anchors);

  const [sheet, setSheet] = useState<{
    initial: Commitment | null;
    defaultStart?: number;
    defaultEnd?: number;
  } | null>(null);
  const [prefsOpen, setPrefsOpen] = useState(false);

  const setView = useCallback((v: View) => {
    setViewState(v);
    history.replaceState(null, "", `#${v}`);
    window.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    const onHash = () => setViewState(viewFromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    setStorageOk(saveState(storage, state));
  }, [state]);

  const update = (patch: Partial<AppState>) => setState((s) => ({ ...s, ...patch, isExample: false }));

  const updateSettings = (s: Partial<Settings>) =>
    setState((st) => {
      const nextSettings: Settings = { ...st.settings, ...s };
      const prayerConfigChanged =
        "location" in s || "prayerMethod" in s || "juristicSchool" in s;
      let nextCommitments = st.commitments;
      if (prayerConfigChanged && nextSettings.location) {
        const times = calculatePrayerTimes({
          lat: nextSettings.location.lat,
          lng: nextSettings.location.lng,
          tz: nextSettings.location.tz,
          method: nextSettings.prayerMethod,
          school: nextSettings.juristicSchool,
        });
        nextCommitments = applyPrayerTimesToSchedule(st.commitments, times);
      }
      return {
        ...st,
        commitments: nextCommitments,
        settings: nextSettings,
        isExample: false,
      };
    });

  const handleCompleteQuiz = (
    commitments: Commitment[],
    settingsPatch: Partial<Settings>,
    quizAnswers: QuizAnswers,
  ) =>
    setState((st) => ({
      ...st,
      commitments,
      quizAnswers,
      settings: { ...st.settings, ...settingsPatch },
      isExample: false,
    }));

  const handleSaveCommitment = (c: Commitment) => {
    const exists = state.commitments.some((x) => x.id === c.id);
    const next = exists ? state.commitments.map((x) => (x.id === c.id ? c : x)) : [...state.commitments, c];
    update({ commitments: next });
    setSheet(null);
  };

  const handleRemoveCommitment = (id: string) => {
    update({ commitments: state.commitments.filter((x) => x.id !== id) });
    setSheet(null);
  };

  const activeTab = view === "refine" ? "today" : view;

  return (
    <div className="shell" data-phase={phase} style={skyStyle}>
      <Atmosphere />

      <header className="topbar">
        <div className="topbar-inner">
          <button type="button" className="brand-btn" onClick={() => setView("today")}>
            <span className="brand-mark">Asr</span>
          </button>

          <button
            type="button"
            className="prefs-trigger"
            onClick={() => setPrefsOpen(true)}
            aria-label="Open preferences"
          >
            Preferences
          </button>
        </div>
      </header>

      <main className="app" id="main">
        {view === "today" && (
          <Today
            state={state}
            anchors={anchors}
            onMakeMoreRoom={() => setView("refine")}
            onEditCommitment={(c) => setSheet({ initial: c })}
            onAddInWindow={(start, end) => setSheet({ initial: null, defaultStart: start, defaultEnd: end % 1440 })}
            onOpenPlan={() => setView("plan")}
          />
        )}

        {view === "plan" && (
          <Plan
            state={state}
            anchors={anchors}
            storageOk={storageOk}
            onAddNew={(defaultStart, defaultEnd) => setSheet({ initial: null, defaultStart, defaultEnd })}
            onEditCommitment={(c) => setSheet({ initial: c })}
            onCompleteQuiz={handleCompleteQuiz}
          />
        )}

        {view === "refine" && (
          <Refine
            state={state}
            anchors={anchors}
            onClose={() => setView("today")}
            onAccept={(proposed: Commitment[]) => {
              update({ commitments: proposed });
              setView("today");
            }}
          />
        )}

        {view === "perspective" && <Perspective state={state} anchors={anchors} />}
      </main>

      {/* Floating optical-glass navigation capsule */}
      <nav className="floating-nav" aria-label="Primary">
        <div className="nav-capsule">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-current={activeTab === t.id ? "page" : undefined}
              onClick={() => setView(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </nav>

      {sheet && (
        <CommitmentSheet
          initial={sheet.initial}
          defaultStart={sheet.defaultStart}
          defaultEnd={sheet.defaultEnd}
          onSave={handleSaveCommitment}
          onRemove={handleRemoveCommitment}
          onCancel={() => setSheet(null)}
        />
      )}

      {prefsOpen && (
        <PreferencesSheet
          settings={state.settings}
          onSettings={updateSettings}
          onApplyPreset={(commitments) => update({ commitments })}
          onReset={() => setState(resetState(storage))}
          onClose={() => setPrefsOpen(false)}
        />
      )}
    </div>
  );
}
