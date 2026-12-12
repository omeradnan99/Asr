import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CityPicker } from "./CityPicker";
import { Confirm, Modal } from "./Modal";
import { ControlIcon } from "./ControlIcon";
import { SetupSteps } from "./SetupSteps";
import {
  CITIES,
  calculatePrayerTimes,
  type PrayerTimes,
} from "../engine/prayers";
import {
  buildScheduleFromQuiz,
  defaultQuizAnswers,
  detectWorkOverlaps,
  type QuizAnswers,
} from "../engine/quiz";
import { buildTimeline } from "../engine/schedule";
import {
  formatCompact,
  formatTime,
  mod,
  parseClock,
  toClock,
} from "../engine/time";
import type {
  Commitment,
  JuristicSchool,
  PrayerMethod,
  Settings,
  UserLocation,
} from "../engine/types";
import { anchorsFromPrayers, skyColorAt } from "../sky";

interface Props {
  stepSlot?: HTMLElement | null;
  settings: Settings;
  initialAnswers?: QuizAnswers;
  replacing: boolean;
  onComplete: (
    commitments: Commitment[],
    settingsPatch: Partial<Settings>,
    answers: QuizAnswers,
  ) => void;
}

const STEPS = [
  {
    id: "location",
    label: "Location",
    caption: "Location",
    icon: "location",
    title: "Where are you spending Ramadan?",
  },
  {
    id: "morning",
    label: "Pre-dawn",
    caption: "Morning",
    icon: "sunrise",
    title: "When do you wake up?",
  },
  {
    id: "midday",
    label: "Work & Midday",
    caption: "Work",
    icon: "work",
    title: "What are your work hours?",
  },
  {
    id: "evening",
    label: "Afternoon & Iftar",
    caption: "Evening",
    icon: "sunset",
    title: "How do you plan your evening?",
  },
  {
    id: "night",
    label: "Night & Sleep",
    caption: "Night",
    icon: "bed",
    title: "When do you go to bed?",
  },
] as const;

export function ScheduleQuiz({
  stepSlot,
  settings,
  initialAnswers,
  replacing,
  onComplete,
}: Props) {
  const [step, setStep] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const [menu, setMenu] = useState(false);
  const [picker, setPicker] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const changedStep = useRef(false);
  useEffect(() => {
    if (!changedStep.current) return;
    const main = heading.current?.closest("main");
    if (main) main.scrollTop = 0;
    heading.current?.focus({ preventScroll: true });
  }, [step]);

  const [location, setLocation] = useState<UserLocation>(
    settings.location ?? {
      label: CITIES[0].label,
      lat: CITIES[0].lat,
      lng: CITIES[0].lng,
      tz: CITIES[0].tz,
    },
  );
  const [method, setMethod] = useState<PrayerMethod>(settings.prayerMethod);
  const [school, setSchool] = useState<JuristicSchool>(settings.juristicSchool);
  const prayers: PrayerTimes = useMemo(
    () =>
      calculatePrayerTimes({
        lat: location.lat,
        lng: location.lng,
        tz: location.tz,
        method,
        school,
      }),
    [location.lat, location.lng, location.tz, method, school],
  );

  const [answers, setAnswers] = useState<QuizAnswers>(() =>
    initialAnswers ? { ...initialAnswers } : defaultQuizAnswers(prayers),
  );

  const workOverlaps = useMemo(
    () => detectWorkOverlaps(answers, prayers),
    [answers, prayers],
  );

  const patchAnswers = (patch: Partial<QuizAnswers>) =>
    setAnswers((cur) => ({ ...cur, ...patch }));

  const goToStep = (next: number) => {
    if (step === next) return;
    changedStep.current = true;
    setStep(next);
  };

  // Recalculate suggested times only while the person is using the suggestion.
  const updateSuggestions = (
    next: PrayerTimes,
    duration = answers.prayerDuration,
  ) => {
    setAnswers((cur) => ({
      ...cur,
      prayerDuration: duration,
      wakeUp:
        cur.wakeUp === mod(prayers.Fajr - cur.suhoorDuration)
          ? mod(next.Fajr - cur.suhoorDuration)
          : cur.wakeUp,
      napStart:
        cur.napStart === mod(prayers.Dhuhr + cur.prayerDuration + 45)
          ? mod(next.Dhuhr + duration + 45)
          : cur.napStart,
      workoutStart:
        cur.workoutStart === mod(prayers.Asr + cur.prayerDuration + 15)
          ? mod(next.Asr + duration + 15)
          : cur.workoutStart,
    }));
  };

  const changeSchool = (value: JuristicSchool) => {
    setSchool(value);
    updateSuggestions(
      calculatePrayerTimes({ ...location, method, school: value }),
    );
  };

  function selectLocation(next: UserLocation, nextMethod: PrayerMethod) {
    setLocation(next);
    setMethod(nextMethod);
    updateSuggestions(
      calculatePrayerTimes({ ...next, method: nextMethod, school }),
    );
  }

  const previewCommitments = useMemo(
    () => buildScheduleFromQuiz(answers, prayers),
    [answers, prayers],
  );
  const previewTimeline = useMemo(
    () => buildTimeline(previewCommitments, settings.minWindowMinutes),
    [previewCommitments, settings.minWindowMinutes],
  );
  const previewAnchors = useMemo(() => anchorsFromPrayers(prayers), [prayers]);

  const liveBarPieces = useMemo(() => {
    const out: {
      key: string;
      start: number;
      width: number;
      isFree: boolean;
      conflict: boolean;
      color: string;
    }[] = [];
    for (const s of previewTimeline.segments) {
      const st = mod(s.start);
      const span = s.duration;
      const chunks: [number, number][] =
        st + span <= 1440
          ? [[st, st + span]]
          : [
              [st, 1440],
              [0, st + span - 1440],
            ];
      chunks.forEach(([a, b], idx) => {
        const w = b - a;
        if (w <= 0) return;
        out.push({
          key: `${s.kind}-${s.start}-${idx}`,
          start: a,
          width: w,
          conflict: s.kind === "conflict",
          isFree: s.kind === "free",
          color: skyColorAt((a + b) / 2, previewAnchors),
        });
      });
    }
    return out;
  }, [previewTimeline.segments, previewAnchors]);

  const curStep = STEPS[step];

  const handleFinish = () =>
    onComplete(
      previewCommitments,
      {
        location,
        prayerMethod: method,
        juristicSchool: school,
      },
      answers,
    );

  return (
    <div className={`screen quiz-screen ${step === 0 ? "location-step" : ""}`}>
      {stepSlot &&
        createPortal(
          <button
            className="setup-progress"
            aria-haspopup="dialog"
            aria-expanded={menu}
            aria-label={`Setup steps: ${step + 1} of ${STEPS.length}`}
            onClick={(e) => {
              e.currentTarget.focus();
              setMenu(true);
            }}
          >
            {step + 1} of {STEPS.length}
            <ControlIcon name="chevron" />
          </button>,
          stepSlot,
        )}
      {menu && (
        <Modal
          titleId="steps-title"
          className="setup-sheet"
          onClose={() => {
            setMenu(false);
          }}
        >
          <div className="sheet-header">
            <h2 className="sheet-title" id="steps-title">
              Setup steps
            </h2>
            <button className="quiz-skip" onClick={() => setMenu(false)}>
              Close
            </button>
          </div>
          <SetupSteps
            steps={STEPS}
            current={step}
            onSelect={(i) => {
              setMenu(false);
              goToStep(i);
            }}
          />
        </Modal>
      )}
      <div className="quiz-intro">
        <div className="quiz-head" key={curStep.id}>
          <span className="sr-only" data-testid="text-setup-progress">
            Step {step + 1} of {STEPS.length} <span aria-hidden="true">·</span>{" "}
            {curStep.caption}
          </span>
          <h1 ref={heading} tabIndex={-1} className="quiz-heading">
            {curStep.title}
          </h1>
        </div>
        {step === 0 && (
          <>
            <button
              className="city-trigger"
              data-testid="select-city"
              aria-haspopup="dialog"
              aria-expanded={picker}
              onClick={(e) => {
                e.currentTarget.focus();
                setPicker(true);
              }}
            >
              <span>{location.label}</span>
              <ControlIcon name="chevron" />
            </button>
            {picker && (
              <CityPicker
                current={location}
                onChoose={selectLocation}
                onDismiss={() => setPicker(false)}
              />
            )}
          </>
        )}
      </div>
      <div className="quiz-stage">
        <div className="quiz-body" key={curStep.id}>
          {/* STEP 1: LOCATION & PRAYER TIMES */}
          {step === 0 && (
            <>
              <div
                className="quiz-prayers"
                role="group"
                aria-label="Calculated prayer times"
                aria-live="polite"
              >
                {(["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"] as const).map(
                  (name) => {
                    const [time, period] = formatTime(prayers[name]).split(" ");
                    return (
                      <div key={name} className="quiz-prayer-item">
                        <span>{name}</span>
                        <strong>{time}</strong>
                        <small>{period}</small>
                      </div>
                    );
                  },
                )}
              </div>
              <div className="prayer-options">
                <button
                  className="prayer-trigger"
                  aria-expanded={expanded}
                  aria-controls="prayer-controls"
                  onClick={() => setExpanded(!expanded)}
                >
                  Prayer settings
                  <span>
                    {school === "hanafi" ? "Hanafi" : "Standard"} ·{" "}
                    {answers.prayerDuration} min <ControlIcon name="chevron" />
                  </span>
                </button>
                <div hidden={!expanded} id="prayer-controls">
                  <div className="quiz-row">
                    <span className="quiz-label">Asr calculation</span>
                    <div className="quiz-choices">
                      <button
                        type="button"
                        className={`quiz-choice ${school === "standard" ? "active" : ""}`}
                        aria-pressed={school === "standard"}

                        onClick={() => changeSchool("standard")}
                      >
                        Standard
                      </button>
                      <button
                        type="button"
                        className={`quiz-choice ${school === "hanafi" ? "active" : ""}`}
                        aria-pressed={school === "hanafi"}

                        onClick={() => changeSchool("hanafi")}
                      >
                        Hanafi
                      </button>
                    </div>
                  </div>

                  <div className="quiz-row">
                    <span className="quiz-label">Time per prayer</span>
                    <div className="quiz-choices">
                      {[10, 15, 20, 30].map((m) => (
                        <button
                          key={m}
                          type="button"
                          className={`quiz-choice ${answers.prayerDuration === m ? "active" : ""}`}
                          aria-pressed={answers.prayerDuration === m}
                          data-testid={`button-prayer-${m}`}

                          onClick={() => updateSuggestions(prayers, m)}
                        >
                          {m} min
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* STEP 2: PRE-DAWN & MORNING */}
          {step === 1 && (
            <>
              <div className="quiz-row">
                <span className="quiz-label">
                  Suhoor <span>Fajr {formatTime(prayers.Fajr)}</span>
                </span>
                <div className="quiz-choices">
                  {[0, 30, 45, 60].map((m) => (
                    <button
                      key={m}
                      type="button"
                      className={`quiz-choice ${answers.suhoorDuration === m ? "active" : ""}`}
                      aria-pressed={answers.suhoorDuration === m}
                      onClick={() =>
                        patchAnswers({
                          suhoorDuration: m,
                          wakeUp:
                            answers.wakeUp ===
                            mod(prayers.Fajr - answers.suhoorDuration)
                              ? mod(prayers.Fajr - m)
                              : answers.wakeUp,
                        })
                      }
                    >
                      {m === 0 ? "Skip" : `${m} min`}
                    </button>
                  ))}
                </div>
              </div>

              <div className="quiz-row">
                <label className="quiz-label" htmlFor="q-wake">
                  Wake up
                </label>
                <input
                  id="q-wake"
                  className="quiz-bare-time"
                  type="time"
                  value={toClock(answers.wakeUp)}
                  onChange={(e) => {
                    const parsed = parseClock(e.target.value);
                    if (parsed !== null) patchAnswers({ wakeUp: parsed });
                  }}
                />
              </div>
            </>
          )}

          {/* STEP 3: WORK & MIDDAY */}
          {step === 2 && (
            <>
              <div className="quiz-row">
                <div className="quiz-choices" role="group" aria-label="Work">
                  <button
                    type="button"
                    className={`quiz-choice ${answers.hasWork ? "active" : ""}`}
                    aria-pressed={answers.hasWork}
                    onClick={() => patchAnswers({ hasWork: true })}
                  >
                    Workday
                  </button>
                  <button
                    type="button"
                    className={`quiz-choice ${!answers.hasWork ? "active" : ""}`}
                    aria-pressed={!answers.hasWork}
                    onClick={() => patchAnswers({ hasWork: false })}
                  >
                    Day off
                  </button>
                </div>
              </div>

              {answers.hasWork && (
                <>
                  <div className="quiz-time-pair">
                    <div className="quiz-row">
                      <label className="quiz-label" htmlFor="q-work-start">
                        From
                      </label>
                      <input
                        id="q-work-start"
                        className="quiz-bare-time"
                        type="time"
                        value={toClock(answers.workStart)}
                        onChange={(e) => {
                          const parsed = parseClock(e.target.value);
                          if (parsed !== null)
                            patchAnswers({ workStart: parsed });
                        }}
                      />
                    </div>
                    <div className="quiz-row">
                      <label className="quiz-label" htmlFor="q-work-end">
                        To
                      </label>
                      <input
                        id="q-work-end"
                        className="quiz-bare-time"
                        type="time"
                        value={toClock(answers.workEnd)}
                        onChange={(e) => {
                          const parsed = parseClock(e.target.value);
                          if (parsed !== null)
                            patchAnswers({ workEnd: parsed });
                        }}
                      />
                    </div>
                  </div>

                  <div className="quiz-row">
                    <span className="quiz-label">Commute each way</span>
                    <div className="quiz-choices travel">
                      {(
                        [
                          { label: "Work from home", minutes: 0 },
                          { label: "15 min", minutes: 15 },
                          { label: "30 min", minutes: 30 },
                          ...(initialAnswers?.commuteMinutes === 45
                            ? [{ label: "45 min", minutes: 45 }]
                            : []),
                          { label: "1 hr", minutes: 60 },
                          { label: "1.5 hrs", minutes: 90 },
                        ] as const
                      ).map((opt) => {
                        const selected =
                          opt.minutes === 0
                            ? !answers.hasCommute
                            : answers.hasCommute &&
                              answers.commuteMinutes === opt.minutes;
                        return (
                          <button
                            data-testid={`button-commute-${opt.minutes}`}
                            key={opt.minutes}
                            type="button"
                            className={`quiz-choice ${selected ? "active" : ""}`}
                            aria-pressed={selected}
                            onClick={() =>
                              patchAnswers(
                                opt.minutes === 0
                                  ? { hasCommute: false, commuteMinutes: 0 }
                                  : {
                                      hasCommute: true,
                                      commuteMinutes: opt.minutes,
                                    },
                              )
                            }
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {workOverlaps.length > 0 && (
                    <div className="quiz-flags" role="status">
                      {workOverlaps.map((flag) => (
                        <p key={flag.kind} className="quiz-flag">
                          Work overlaps with {flag.label} (
                          {formatTime(flag.windowStart)} –{" "}
                          {formatTime(flag.windowEnd)}).
                        </p>
                      ))}
                    </div>
                  )}
                </>
              )}

              <div className="quiz-row">
                <span className="quiz-label">Midday nap</span>
                <div className="quiz-choices">
                  <button
                    type="button"
                    className={`quiz-choice ${!answers.hasNap ? "active" : ""}`}
                    aria-pressed={!answers.hasNap}
                    onClick={() => patchAnswers({ hasNap: false })}
                  >
                    None
                  </button>
                  {[30, 60, 90].map((m) => (
                    <button
                      key={m}
                      type="button"
                      className={`quiz-choice ${answers.hasNap && answers.napDuration === m ? "active" : ""}`}
                      aria-pressed={answers.hasNap && answers.napDuration === m}
                      onClick={() =>
                        patchAnswers({ hasNap: true, napDuration: m })
                      }
                    >
                      {m} min
                    </button>
                  ))}
                </div>
              </div>

              {answers.hasNap && (
                <div className="quiz-row">
                  <label className="quiz-label" htmlFor="q-nap-start">
                    Nap starts
                  </label>
                  <input
                    id="q-nap-start"
                    className="quiz-bare-time"
                    type="time"
                    value={toClock(answers.napStart)}
                    onChange={(e) => {
                      const parsed = parseClock(e.target.value);
                      if (parsed !== null) patchAnswers({ napStart: parsed });
                    }}
                  />
                </div>
              )}
            </>
          )}

          {/* STEP 4: AFTERNOON & IFTAR */}
          {step === 3 && (
            <>
              <div className="quiz-row">
                <span className="quiz-label">Workout</span>
                <div className="quiz-choices">
                  <button
                    type="button"
                    className={`quiz-choice ${!answers.hasWorkout ? "active" : ""}`}
                    aria-pressed={!answers.hasWorkout}
                    onClick={() => patchAnswers({ hasWorkout: false })}
                  >
                    None
                  </button>
                  {[30, 45, 60].map((m) => (
                    <button
                      key={m}
                      type="button"
                      className={`quiz-choice ${answers.hasWorkout && answers.workoutDuration === m ? "active" : ""}`}
                      aria-pressed={
                        answers.hasWorkout && answers.workoutDuration === m
                      }
                      onClick={() =>
                        patchAnswers({ hasWorkout: true, workoutDuration: m })
                      }
                    >
                      {m} min
                    </button>
                  ))}
                </div>
              </div>

              {answers.hasWorkout && (
                <div className="quiz-row">
                  <label className="quiz-label" htmlFor="q-wo-start">
                    Workout starts
                  </label>
                  <input
                    id="q-wo-start"
                    className="quiz-bare-time"
                    type="time"
                    value={toClock(answers.workoutStart)}
                    onChange={(e) => {
                      const parsed = parseClock(e.target.value);
                      if (parsed !== null)
                        patchAnswers({ workoutStart: parsed });
                    }}
                  />
                </div>
              )}

              <div className="quiz-row">
                <span className="quiz-label">
                  Iftar <span>Maghrib {formatTime(prayers.Maghrib)}</span>
                </span>
                <div className="quiz-choices">
                  {[30, 45, 60].map((m) => (
                    <button
                      key={m}
                      type="button"
                      className={`quiz-choice ${answers.iftarDuration === m ? "active" : ""}`}
                      aria-pressed={answers.iftarDuration === m}
                      onClick={() => patchAnswers({ iftarDuration: m })}
                    >
                      {m} min
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* STEP 5: NIGHT & SLEEP */}
          {step === 4 && (
            <>
              <div className="quiz-row">
                <span className="quiz-label">
                  Taraweeh <span>Isha {formatTime(prayers.Isha)}</span>
                </span>
                <div className="quiz-choices">
                  {[0, 45, 60, 75, 90].map((m) => (
                    <button
                      key={m}
                      type="button"
                      className={`quiz-choice ${answers.taraweehDuration === m ? "active" : ""}`}
                      aria-pressed={answers.taraweehDuration === m}
                      onClick={() => patchAnswers({ taraweehDuration: m })}
                    >
                      {m === 0 ? "Skip" : `${m} min`}
                    </button>
                  ))}
                </div>
              </div>

              <div className="quiz-row">
                <label className="quiz-label" htmlFor="q-bed">
                  Bedtime
                </label>
                <input
                  id="q-bed"
                  className="quiz-bare-time"
                  type="time"
                  value={toClock(answers.bedtime)}
                  onChange={(e) => {
                    const parsed = parseClock(e.target.value);
                    if (parsed !== null) patchAnswers({ bedtime: parsed });
                  }}
                />
              </div>

              {previewTimeline.conflicts.length > 0 && (
                <div className="quiz-flags" role="status">
                  {previewTimeline.conflicts.map((c, i) => (
                    <p className="quiz-flag" key={i}>
                      {c.a} and {c.b} overlap by {formatCompact(c.minutes)}.
                    </p>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
        <div className="quiz-footer">
          {step > 0 && (
            <button
              type="button"
              className="quiz-nav-link"
              data-testid="button-back"
              onClick={() => goToStep(step - 1)}
            >
              <ControlIcon name="arrow" /> Back
            </button>
          )}
          <button
            type="button"
            className="quiz-nav-next"
            data-testid="button-next"

            onClick={() =>
              step < STEPS.length - 1
                ? goToStep(step + 1)
                : replacing
                  ? setConfirming(true)
                  : handleFinish()
            }
          >
            {step < STEPS.length - 1
              ? "Continue"
              : replacing
                ? "Save changes"
                : "Build my day"}{" "}
            <ControlIcon name="arrow" />
          </button>
        </div>
      </div>
      {confirming && (
        <Confirm
          title="Replace your schedule?"
          message="This rebuilds your day from these answers. Individual edits and added tasks will be replaced."
          action="Replace schedule"
          onConfirm={handleFinish}
          onClose={() => setConfirming(false)}
        />
      )}
      {step > 0 && (
        <div
          className="quiz-live-preview"
          aria-live="polite"
          data-testid="status-day-estimate"
        >
          <div className="quiz-live-head">
            <span className="sr-only">
              {step === 4 ? "Your day" : "Day estimate"}
            </span>
            <span className="quiz-live-stats">
              <strong>
                {formatCompact(previewTimeline.meaningfulMinutes)}
              </strong>{" "}
              open <i>·</i>{" "}
              <strong>{formatCompact(previewTimeline.sleepMinutes)}</strong>{" "}
              sleep
            </span>
          </div>
          <svg
            className="quiz-live-bar"
            viewBox="0 0 1440 16"
            preserveAspectRatio="none"
            role="img"
            aria-label={`Live preview: ${formatCompact(previewTimeline.meaningfulMinutes)} open time and ${formatCompact(previewTimeline.sleepMinutes)} sleep.`}
          >
            <defs>
              <pattern
                id="preview-hatch"
                width="12"
                height="8"
                patternUnits="userSpaceOnUse"
                patternTransform="skewX(-45)"
              >
                <rect width="12" height="8" fill="var(--dial-hatch-bg)" />
                <rect width="5" height="8" fill="var(--dial-hatch-stripe)" />
              </pattern>
            </defs>
            <rect
              x="0"
              y="2"
              width="1440"
              height="12"
              rx="6"
              fill="var(--bar-rail-fill)"
            />
            {liveBarPieces.map((p) => (
              <rect
                key={p.key}
                x={p.start + 1.5}
                y={p.isFree ? 1.5 : 3.5}
                width={Math.max(2, p.width - 3)}
                height={p.isFree ? 13 : 9}
                rx="4"
                fill={
                  p.conflict
                    ? "url(#preview-hatch)"
                    : p.isFree
                      ? "var(--dial-free-end)"
                      : p.color
                }
                stroke={p.isFree ? "var(--dial-free-outline)" : "none"}
                strokeWidth={p.isFree ? 2 : 0}
              />
            ))}
          </svg>
        </div>
      )}
    </div>
  );
}
