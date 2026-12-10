import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react";
import { Today } from "./screens/Today";
import { Plan } from "./screens/Plan";
import { Refine } from "./screens/Refine";
import { Atmosphere } from "./components/Atmosphere";
import { AppNavigation } from "./components/AppNavigation";
import { ControlIcon } from "./components/ControlIcon";
import { CommitmentSheet } from "./components/CommitmentSheet";
import { PreferencesSheet } from "./components/PreferencesSheet";
import { ScheduleQuiz } from "./components/ScheduleQuiz";
import { applyPrayerTimesToSchedule, calculatePrayerTimes } from "./engine/prayers";
import type { QuizAnswers } from "./engine/quiz";
import { mod, spanMinutes } from "./engine/time";
import { getBrowserStorage, loadState, resetState, saveState, type AppState } from "./store";
import type { Commitment, Settings } from "./engine/types";
import { useNowMinutes } from "./hooks";
import { anchorsFor, dayThemeVars, skyPhase } from "./sky";

type View = "today" | "plan" | "refine";

function viewFromHash(): View {
  const h = window.location.hash.replace("#", "");
  return (["today", "plan", "refine"] as View[]).includes(h as View) ? (h as View) : "today";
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
  const skyMinute = Math.floor(now / 5) * 5;
  const dayTheme = useMemo(() => dayThemeVars(skyMinute, anchors), [skyMinute, anchors]);
  const phase = skyPhase(skyMinute, anchors);

  useEffect(() => {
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

  const handleSaveCommitment = (c: Commitment, options?: { commuteMinutes?: number | null }) => {
    const prev = state.commitments.find((x) => x.id === c.id);
    let next = prev ? state.commitments.map((x) => (x.id === c.id ? c : x)) : [...state.commitments, c];

    if (c.name === "Work" && options && "commuteMinutes" in options) {
      const toId = `commute-to-${c.id}`;
      const fromId = `commute-from-${c.id}`;
      const prevStart = prev?.start ?? c.start;
      const prevEnd = prev?.end ?? c.end;
      next = next.filter(
        (x) =>
          x.id !== toId &&
          x.id !== fromId &&
          !(x.name === "Commute" && (x.end === prevStart || x.start === prevEnd)),
      );
      if (options.commuteMinutes && options.commuteMinutes > 0) {
        const m = options.commuteMinutes;
        next.push(
          {
            id: toId,
            name: "Commute",
            category: "work",
            start: mod(c.start - m),
            end: c.start,
            flexible: false,
          },
          {
            id: fromId,
            name: "Commute",
            category: "work",
            start: c.end,
            end: mod(c.end + m),
            flexible: false,
          },
        );
      }
    }

    update({ commitments: next });
    setSheet(null);
  };

  const handleRemoveCommitment = (id: string) => {
    update({ commitments: state.commitments.filter((x) => x.id !== id) });
    setSheet(null);
  };

  const activeTab = view === "refine" ? "today" : view;

  return (
    <div className="shell" data-phase={phase} data-polarity={dayTheme.polarity} style={dayTheme.vars as CSSProperties}>
      <Atmosphere />

      <header className="topbar">
        <div className="topbar-inner">
          <button
            type="button"
            className="brand-btn"
            onClick={() => {
              setShowOnboarding(false);
              setView("today");
            }}
          >
            <span className="brand-mark">Asr</span>
          </button>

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
        </div>
      </header>

      <main className="app" id="main">
        {showOnboarding ? (
          <ScheduleQuiz
            settings={state.settings}
            initialAnswers={state.quizAnswers}
            skipLabel="Skip for now"
            onComplete={(commitments, settingsPatch, quizAnswers) => {
              handleCompleteQuiz(commitments, settingsPatch, quizAnswers);
              setShowOnboarding(false);
              setView("today");
            }}
            onSkip={() => {
              setShowOnboarding(false);
              setView("today");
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
                  setSheet({ initial: null, mode: "window", defaultStart: start, defaultEnd: end % 1440 })
                }
                onOpenPlan={() => setView("plan")}
              />
            )}

            {view === "plan" && (
              <Plan
                state={state}
                anchors={anchors}
                storageOk={storageOk}
                onAddNew={(defaultStart, defaultEnd, mode) =>
                  setSheet({ initial: null, mode: mode ?? "schedule", defaultStart, defaultEnd })
                }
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
          </>
        )}
      </main>

      {!showOnboarding && <AppNavigation current={activeTab} onNavigate={setView} />}

      {sheet && (
        <CommitmentSheet
          initial={sheet.initial}
          mode={sheet.mode}
          anchors={anchors}
          existingCommuteMinutes={
            sheet.initial?.name === "Work"
              ? (() => {
                  const adj = state.commitments.find(
                    (x) =>
                      x.name === "Commute" &&
                      (x.end === sheet.initial!.start || x.start === sheet.initial!.end),
                  );
                  return adj ? spanMinutes(adj.start, adj.end) : undefined;
                })()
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
          onApplyPreset={(commitments) => update({ commitments })}
          onReset={() => setState(resetState(storage))}
          onClose={() => setPrefsOpen(false)}
        />
      )}
    </div>
  );
}
