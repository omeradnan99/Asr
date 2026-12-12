import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  type CSSProperties,
} from "react";
import { Today } from "./screens/Today";
import { Plan } from "./screens/Plan";
import { Refine } from "./screens/Refine";
import { Atmosphere } from "./components/Atmosphere";
import { AppNavigation } from "./components/AppNavigation";
import { ControlIcon } from "./components/ControlIcon";
import { CommitmentSheet } from "./components/CommitmentSheet";
import { PreferencesSheet } from "./components/PreferencesSheet";
import { ScheduleQuiz } from "./components/ScheduleQuiz";
import {
  applyPrayerTimesToSchedule,
  calculatePrayerTimes,
} from "./engine/prayers";
import type { QuizAnswers } from "./engine/quiz";
import { commuteLength, saveEntry } from "./engine/edit";
import {
  getBrowserStorage,
  loadState,
  resetState,
  saveState,
  type AppState,
} from "./store";
import type { Commitment, Settings } from "./engine/types";
import { useNowMinutes } from "./hooks";
import { anchorsFor, dayThemeVars, skyPhase } from "./sky";

type View = "today" | "plan" | "refine";

function viewFromHash(): View {
  const h = window.location.hash.replace("#", "");
  return (["today", "plan", "refine"] as View[]).includes(h as View)
    ? (h as View)
    : "today";
}

export default function App() {
  const storage = getBrowserStorage();
  const [state, setState] = useState<AppState>(() => loadState(storage));
  const [storageOk, setStorageOk] = useState(true);
  const [view, setViewState] = useState<View>(viewFromHash);
  const [showOnboarding, setShowOnboarding] = useState<boolean>(
    () => state.isExample && !window.location.hash,
  );
  const now = useNowMinutes();
  const anchors = useMemo(
    () => anchorsFor(state.settings, state.commitments),
    [state.settings, state.commitments],
  );
  // The background follows the device's local clock, shifting from warm vanilla to soft charcoal.
  const skyMinute = Math.floor(now);
  const dayTheme = useMemo(
    () => dayThemeVars(skyMinute, anchors),
    [skyMinute, anchors],
  );
  const phase = skyPhase(skyMinute, anchors);

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.polarity = dayTheme.polarity;
    root.style.backgroundColor = dayTheme.themeColor;
    root.style.colorScheme = dayTheme.polarity;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", dayTheme.themeColor);
  }, [dayTheme.polarity, dayTheme.themeColor]);

  const [sheet, setSheet] = useState<{
    initial: Commitment | null;
    mode?: "schedule" | "window";
    defaultStart?: number;
    defaultEnd?: number;
  } | null>(null);
  const [prefsOpen, setPrefsOpen] = useState(false);

  const setView = useCallback((v: View) => {
    setShowOnboarding(false);
    setViewState(v);
    history.replaceState(null, "", `#${v}`);
    window.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    const onHash = () => {
      setShowOnboarding(false);
      setViewState(viewFromHash());
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    setStorageOk(saveState(storage, state));
  }, [state]);

  const update = (patch: Partial<AppState>) =>
    setState((s) => ({ ...s, ...patch, isExample: false }));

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

  const handleSaveCommitment = (
    c: Commitment,
    options?: { commuteMinutes?: number | null },
  ) => {
    update({
      commitments: saveEntry(state.commitments, c, options?.commuteMinutes),
    });
    setSheet(null);
  };

  const handleRemoveCommitment = (id: string) => {
    update({ commitments: state.commitments.filter((x) => x.id !== id) });
    setSheet(null);
  };

  useLayoutEffect(() => {
    const main = document.getElementById("main");
    if (main) {
      main.scrollTop = 0;
      main.focus({ preventScroll: true });
    }
  }, [view, showOnboarding]);

  const openSetup = () => {
    setView("plan");
    setShowOnboarding(true);
  };
  const activeTab = view === "refine" ? "today" : view;

  return (
    <div
      className="shell"
      data-phase={phase}
      data-polarity={dayTheme.polarity}
      style={dayTheme.vars as CSSProperties}
    >
      <Atmosphere />

      <header className="topbar">
        <div className="topbar-inner">
          <button
            type="button"
            className="brand-btn"
            data-testid="button-home"
            onClick={() => setView("today")}
          >
            <ControlIcon name="mark" />
            <span className="brand-mark">Asr</span>
          </button>
          {showOnboarding ? (
            <button
              type="button"
              className="quiz-skip"
              onClick={() => setView(view)}
              data-testid="button-skip-setup"
            >
              {view === "plan" ? "Back to timeline" : "Skip for now"}
              <ControlIcon name="arrow" />
            </button>
          ) : (
            <button
              type="button"
              className="prefs-trigger"
              onClick={() => setPrefsOpen(true)}
              aria-label="Open preferences"
              aria-haspopup="dialog"
              aria-expanded={prefsOpen}
              data-testid="button-preferences"
              title="Preferences"
            >
              <ControlIcon name="sliders" />
            </button>
          )}
        </div>
      </header>
      {!storageOk && (
        <p className="save-alert" role="alert">
          Storage unavailable. Changes will only last until you close this page.
        </p>
      )}

      <main className="app" id="main" tabIndex={-1}>
        {showOnboarding ? (
          <ScheduleQuiz
            settings={state.settings}
            initialAnswers={state.quizAnswers}
            replacing={!state.isExample}
            onComplete={(commitments, settingsPatch, quizAnswers) => {
              handleCompleteQuiz(commitments, settingsPatch, quizAnswers);
              setView(view);
            }}
          />
        ) : (
          <>
            {view === "today" && (
              <Today
                state={state}
                anchors={anchors}
                onMakeMoreRoom={() => setView("refine")}
                onEditCommitment={(c) => setSheet({ initial: c })}
                onAddInWindow={(start, end) =>
                  setSheet({
                    initial: null,
                    mode: "window",
                    defaultStart: start,
                    defaultEnd: end % 1440,
                  })
                }
                onOpenPlan={() => setView("plan")}
                onSetup={openSetup}
              />
            )}

            {view === "plan" && (
              <Plan
                state={state}
                anchors={anchors}
                onAddNew={(defaultStart, defaultEnd, mode) =>
                  setSheet({
                    initial: null,
                    mode: mode ?? "schedule",
                    defaultStart,
                    defaultEnd,
                  })
                }
                onEditCommitment={(c) => setSheet({ initial: c })}
                onSetup={openSetup}
              />
            )}

            {view === "refine" && (
              <Refine
                state={state}
                anchors={anchors}
                onClose={() => setView("today")}
                onPlan={() => setView("plan")}
                onAccept={(proposed: Commitment[]) => {
                  update({ commitments: proposed });
                  setView("today");
                }}
              />
            )}
          </>
        )}
      </main>

      {!showOnboarding && (
        <AppNavigation current={activeTab} onNavigate={setView} />
      )}

      {sheet && (
        <CommitmentSheet
          initial={sheet.initial}
          mode={sheet.mode}
          anchors={anchors}
          existingCommuteMinutes={
            sheet.initial?.name === "Work"
              ? commuteLength(state.commitments, sheet.initial)
              : undefined
          }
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
          onSetup={() => {
            setPrefsOpen(false);
            openSetup();
          }}
          onApplyPreset={(commitments) =>
            update({ commitments, quizAnswers: undefined })
          }
          onReset={() => setState(resetState(storage))}
          onClose={() => setPrefsOpen(false)}
        />
      )}
    </div>
  );
}
