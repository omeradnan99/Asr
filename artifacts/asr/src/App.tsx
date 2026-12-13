import { WeekPicker } from "./components/WeekPicker";
import {
  dateKey,
  dateFor,
  weekDates,
  loadDays,
  emptyDay,
  copyDay,
  solarInput,
  capDuha,
  WEEK_KEY,
} from "./week";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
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
  duhaWindow,
} from "./engine/prayers";
import type { QuizAnswers } from "./engine/quiz";
import { commuteLength, saveEntry } from "./engine/edit";
import { getBrowserStorage, resetState, type AppState } from "./store";
import type { Commitment, Settings } from "./engine/types";
import { anchorsFor } from "./sky";

type View = "today" | "plan" | "refine";

function viewFromHash(): View {
  const h = window.location.hash.replace("#", "");
  return (["today", "plan", "refine"] as View[]).includes(h as View)
    ? (h as View)
    : "today";
}

export default function App() {
  const storage = getBrowserStorage();
  const [today, setToday] = useState(() => dateKey(new Date()));
  const [days, setDays] = useState(() => loadDays(storage, today));
  const [selected, setSelected] = useState(today);
  const [view, setViewState] = useState<View>(viewFromHash);
  const active = view === "plan" ? selected : today;
  const date = useMemo(() => dateFor(active), [active]);
  const state = useMemo(
    () =>
      days[active] ??
      emptyDay(days[today] ?? days[Object.keys(days).sort().at(-1)!], active),
    [days, active, today],
  );
  const setState = (change: (prev: AppState) => AppState) =>
    setDays((prev) => ({ ...prev, [active]: change(prev[active] ?? state) }));
  const sun = solarInput(state.settings, date);
  const [settingsError, setSettingsError] = useState("");
  const [storageOk, setStorageOk] = useState(true);
  const [showOnboarding, setShowOnboarding] = useState<boolean>(
    () => state.isExample && !window.location.hash,
  );
  const anchors = useMemo(
    () => anchorsFor(state.settings, state.commitments, date),
    [state.settings, state.commitments, date],
  );
  const [sheet, setSheet] = useState<{
    initial: Commitment | null;
    mode?: "schedule" | "window";
    defaultStart?: number;
    defaultEnd?: number;
  } | null>(null);
  const [stepSlot, setStepSlot] = useState<HTMLDivElement | null>(null);
  const [prefsOpen, setPrefsOpen] = useState(false);

  const setView = useCallback(
    (v: View) => {
      if (v === "today") setSelected(today);
      setShowOnboarding(false);
      setViewState(v);
      history.replaceState(null, "", `#${v}`);
      window.scrollTo({ top: 0 });
    },
    [today],
  );

  useEffect(() => {
    const onHash = () => {
      setShowOnboarding(false);
      setViewState(viewFromHash());
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    try {
      if (!storage) throw new Error();
      storage.setItem(WEEK_KEY, JSON.stringify(days));
      setStorageOk(true);
    } catch {
      setStorageOk(false);
    }
  }, [days, storage]);
  useEffect(() => {
    if (showOnboarding || sheet || prefsOpen) return;
    function tick() {
      const key = dateKey(new Date());
      if (key !== today) {
        setToday(key);
        if (selected === today || !weekDates(key).includes(selected))
          setSelected(key);
      }
    }
    tick();
    const id = setInterval(tick, 30000);
    return () => clearInterval(id);
  }, [showOnboarding, sheet, prefsOpen, today, selected]);

  const update = (patch: Partial<AppState>) =>
    setState((s) => ({ ...s, ...patch, isExample: false }));

  const updateSettings = (s: Partial<Settings>) => {
    try {
      capDuha(state.commitments, { ...state.settings, ...s }, date);
    } catch (e) {
      setSettingsError(String(e));
      return;
    }
    setSettingsError("");
    setState((st) => {
      const nextSettings: Settings = { ...st.settings, ...s };
      const prayerConfigChanged =
        "location" in s || "prayerMethod" in s || "juristicSchool" in s;
      let nextCommitments = st.commitments;
      if (prayerConfigChanged && nextSettings.location) {
        const times = calculatePrayerTimes({
          date,
          lat: nextSettings.location.lat,
          lng: nextSettings.location.lng,
          tz: nextSettings.location.tz,
          method: nextSettings.prayerMethod,
          school: nextSettings.juristicSchool,
        });
        nextCommitments = capDuha(
          applyPrayerTimesToSchedule(st.commitments, times),
          nextSettings,
          date,
        );
      }
      return {
        ...st,
        commitments: nextCommitments,
        settings: nextSettings,
        isExample: false,
      };
    });
  };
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
    setSelected(active);
    setView("plan");
    setShowOnboarding(true);
  };
  const activeTab = view === "refine" ? "today" : view;

  return (
    <div className="shell">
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
          {showOnboarding && <div className="step-slot" ref={setStepSlot} />}
          {showOnboarding ? (
            <button
              type="button"
              className="quiz-skip"
              onClick={() => setView(view)}
              data-testid="button-skip-setup"
            >
              {view === "plan" ? "Close" : "Skip"}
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
            date={date}
            stepSlot={stepSlot}
            settings={state.settings}
            initialAnswers={state.quizAnswers}
            replacing={!!days[active] && !state.isExample}
            onComplete={(commitments, settingsPatch, quizAnswers) => {
              handleCompleteQuiz(commitments, settingsPatch, quizAnswers);
              setView(view);
            }}
          />
        ) : (
          <>
            {view === "today" && (
              <Today
                key={today}
                onTomorrow={() => {
                  setSelected(weekDates(today)[1]);
                  setView("plan");
                }}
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
                key={active}
                week={
                  <WeekPicker
                    today={today}
                    selected={active}
                    days={days}
                    located={!!sun}
                    hasInvites={state.commitments.some(
                      (c) => c.name === "Get Together",
                    )}
                    onSelect={setSelected}
                    onCopy={(keys, invites) => {
                      const copies = Object.fromEntries(
                        keys.map((key) => [key, copyDay(state, key, invites)]),
                      );
                      setDays((prev) => ({ ...prev, ...copies }));
                    }}
                  />
                }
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
                live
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
          duha={sun ? duhaWindow(sun) : undefined}
          initial={sheet.initial}
          mode={sheet.mode}
          anchors={anchors}
          existingCommuteMinutes={
            sheet.initial?.name === "Work" || sheet.initial?.name === "School"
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
          date={date}
          settingsError={settingsError}
          settings={state.settings}
          onSettings={updateSettings}
          onSetup={() => {
            setPrefsOpen(false);
            openSetup();
          }}
          onApplyPreset={(commitments) =>
            update({ commitments, quizAnswers: undefined })
          }
          onReset={() => {
            setSelected(today);
            setDays({ [today]: resetState(storage) });
          }}
          onClose={() => setPrefsOpen(false)}
        />
      )}
    </div>
  );
}
