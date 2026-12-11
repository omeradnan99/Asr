import { useEffect, useMemo, useRef, useState } from "react";
import { SetupSteps } from "./SetupSteps";
import {
  CITIES,
  calculatePrayerTimes,
  defaultMethodForCoords,
  nearestCityLabel,
  type PrayerTimes,
} from "../engine/prayers";
import {
  buildScheduleFromQuiz,
  defaultQuizAnswers,
  detectWorkOverlaps,
  type QuizAnswers,
} from "../engine/quiz";
import { buildTimeline } from "../engine/schedule";
import { formatCompact, formatTime, mod, parseClock, toClock } from "../engine/time";
import type { Commitment, JuristicSchool, PrayerMethod, Settings, UserLocation } from "../engine/types";
import { anchorsFromPrayers, skyColorAt } from "../sky";

interface Props {
  settings: Settings;
  initialAnswers?: QuizAnswers;
  skipLabel?: string;
  onComplete: (
    commitments: Commitment[],
    settingsPatch: Partial<Settings>,
    answers: QuizAnswers,
  ) => void;
  onSkip: () => void;
}

const STEPS = [
  { id: "location", label: "Location", caption: "Location", icon: "location", title: "Where are you spending Ramadan?", sub: "Local prayer times, calculated privately on this device." },
  { id: "morning", label: "Pre-dawn", caption: "Morning", icon: "sunrise", title: "How does your morning begin?", sub: "Suhoor sits right before Fajr so your pre-dawn stays unhurried." },
  { id: "midday", label: "Work & Midday", caption: "Work", icon: "work", title: "What shapes the middle of your day?", sub: "Work pauses automatically for a midday nap." },
  { id: "evening", label: "Afternoon & Iftar", caption: "Evening", icon: "sunset", title: "How do you move toward sunset?", sub: "Add an optional workout and choose how long you take for Iftar." },
  { id: "night", label: "Night & Sleep", caption: "Night", icon: "bed", title: "How does your night close?", sub: "Set Taraweeh after Isha and the time you wind down for sleep." },
] as const;

const FADE_OUT_MS = 180;
const EXIT_FADE_MS = 260;

export function ScheduleQuiz({ settings, initialAnswers, skipLabel = "Skip to timeline", onComplete, onSkip }: Props) {
  const [step, setStep] = useState(0);
  const [stepPhase, setStepPhase] = useState<"in" | "out">("in");
  const [exiting, setExiting] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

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
  const [geoStatus, setGeoStatus] = useState<string>("");
  const [geoLoading, setGeoLoading] = useState(false);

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
    if (next === step || exiting) return;
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    setStepPhase("out");
    timerRef.current = window.setTimeout(() => {
      setStep(next);
      setStepPhase("in");
      timerRef.current = null;
    }, FADE_OUT_MS);
  };

  const handleUseLocation = () => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setGeoStatus("Location unavailable here — pick a city instead.");
      return;
    }
    setGeoLoading(true);
    setGeoStatus("Finding your location…");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const label = nearestCityLabel(lat, lng);
        const nextMethod = defaultMethodForCoords(lat, lng);
        const nextPrayers = calculatePrayerTimes({ lat, lng, method: nextMethod, school });
        setLocation({ label, lat, lng });
        setMethod(nextMethod);
        setAnswers((cur) => ({
          ...cur,
          wakeUp: mod(nextPrayers.Fajr - cur.suhoorDuration),
          napStart: mod(nextPrayers.Dhuhr + cur.prayerDuration + 45),
          workoutStart: mod(nextPrayers.Asr + cur.prayerDuration + 15),
        }));
        setGeoStatus(`Located near ${label}`);
        setGeoLoading(false);
      },
      () => {
        setGeoStatus("Could not access location — choose a city instead.");
        setGeoLoading(false);
      },
      { timeout: 8000 },
    );
  };

  const handleSelectCity = (label: string) => {
    const found = CITIES.find((c) => c.label === label);
    if (!found) return;
    const nextPrayers = calculatePrayerTimes({
      lat: found.lat,
      lng: found.lng,
      tz: found.tz,
      method: found.defaultMethod,
      school,
    });
    setLocation({ label: found.label, lat: found.lat, lng: found.lng, tz: found.tz });
    setMethod(found.defaultMethod);
    setGeoStatus("");
    setAnswers((cur) => ({
      ...cur,
      wakeUp: mod(nextPrayers.Fajr - cur.suhoorDuration),
      napStart: mod(nextPrayers.Dhuhr + cur.prayerDuration + 45),
      workoutStart: mod(nextPrayers.Asr + cur.prayerDuration + 15),
    }));
  };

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
    const out: { key: string; start: number; width: number; isFree: boolean; color: string }[] = [];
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
          isFree: s.kind === "free",
          color: skyColorAt((a + b) / 2, previewAnchors),
        });
      });
    }
    return out;
  }, [previewTimeline.segments, previewAnchors]);

  const curStep = STEPS[step];

  const handleFinish = () => {
    if (exiting) return;
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    setExiting(true);
    timerRef.current = window.setTimeout(() => {
      onComplete(
        previewCommitments,
        {
          location,
          prayerMethod: method,
          juristicSchool: school,
        },
        answers,
      );
    }, EXIT_FADE_MS);
  };

  const handleSkip = () => {
    if (exiting) return;
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    setExiting(true);
    timerRef.current = window.setTimeout(() => {
      onSkip();
    }, EXIT_FADE_MS);
  };

  return (
    <div className={`screen quiz-screen ${exiting ? "quiz-exiting" : ""}`}>
      <div className="quiz-topbar">
        <SetupSteps steps={STEPS} current={step} onSelect={goToStep} />
      </div>

      <div className="quiz-stage">
        <div className={`quiz-slide ${stepPhase === "out" ? "is-out" : "is-in"}`} key={curStep.id}>
          <div className="quiz-head">
            <span className="quiz-eyebrow" data-testid="text-setup-progress">
              Step {step + 1} of {STEPS.length}
            </span>
            <h1 className="editorial-heading quiz-heading">{curStep.title}</h1>
            <p className="editorial-sub">{curStep.sub}</p>
          </div>

          <div className="quiz-body">
            {/* STEP 1: LOCATION & PRAYER TIMES */}
            {step === 0 && (
              <>
                <div className="quiz-inline-controls">
                  <select
                    className="quiz-bare-select"
                    aria-label="Choose a city"
                    value={CITIES.some((c) => c.label === location.label) ? location.label : ""}
                    onChange={(e) => handleSelectCity(e.target.value)}
                  >
                    {!CITIES.some((c) => c.label === location.label) && (
                      <option value="">{location.label}</option>
                    )}
                    {CITIES.map((c) => (
                      <option key={c.label} value={c.label}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="quiz-text-action"
                    onClick={handleUseLocation}
                    disabled={geoLoading}
                  >
                    {geoLoading ? "Finding…" : "Use my location"}
                  </button>
                </div>
                {geoStatus && <p className="quiz-hint">{geoStatus}</p>}

                <div className="quiz-row">
                  <span className="quiz-label">Juristic school</span>
                  <div className="quiz-choices">
                    <button
                      type="button"
                      className={`quiz-choice ${school === "standard" ? "active" : ""}`}
                      aria-pressed={school === "standard"}
                      onClick={() => setSchool("standard")}
                    >
                      Standard
                    </button>
                    <button
                      type="button"
                      className={`quiz-choice ${school === "hanafi" ? "active" : ""}`}
                      aria-pressed={school === "hanafi"}
                      onClick={() => setSchool("hanafi")}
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
                        onClick={() => patchAnswers({ prayerDuration: m })}
                      >
                        {m} min
                      </button>
                    ))}
                  </div>
                </div>

                <div className="quiz-prayers" aria-label="Calculated prayer times">
                  {(["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"] as const).map((name) => (
                    <div key={name} className="quiz-prayer-item">
                      <span className="quiz-prayer-name">{name}</span>
                      <span className="quiz-prayer-time">{formatTime(prayers[name])}</span>
                    </div>
                  ))}
                </div>
              </>
            )}

            {/* STEP 2: PRE-DAWN & MORNING */}
            {step === 1 && (
              <>
                <div className="quiz-row">
                  <span className="quiz-label">Suhoor before Fajr ({formatTime(prayers.Fajr)})</span>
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
                            wakeUp: m > 0 ? mod(prayers.Fajr - m) : prayers.Fajr,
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
                    Wake-up time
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
                  <span className="quiz-label">Work</span>
                  <div className="quiz-choices">
                    <button
                      type="button"
                      className={`quiz-choice ${answers.hasWork ? "active" : ""}`}
                      aria-pressed={answers.hasWork}
                      onClick={() => patchAnswers({ hasWork: true })}
                    >
                      Yes
                    </button>
                    <button
                      type="button"
                      className={`quiz-choice ${!answers.hasWork ? "active" : ""}`}
                      aria-pressed={!answers.hasWork}
                      onClick={() => patchAnswers({ hasWork: false })}
                    >
                      No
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
                            if (parsed !== null) patchAnswers({ workStart: parsed });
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
                            if (parsed !== null) patchAnswers({ workEnd: parsed });
                          }}
                        />
                      </div>
                    </div>

                    <div className="quiz-row">
                      <span className="quiz-label">Commute each way</span>
                      <div className="quiz-choices">
                        {(
                          [
                            { label: "Work from home", minutes: 0 },
                            { label: "15 min", minutes: 15 },
                            { label: "30 min", minutes: 30 },
                            { label: "1 hr", minutes: 60 },
                            { label: "1.5 hrs", minutes: 90 },
                          ] as const
                        ).map((opt) => {
                          const selected =
                            opt.minutes === 0
                              ? !answers.hasCommute
                              : answers.hasCommute && answers.commuteMinutes === opt.minutes;
                          return (
                            <button
                              key={opt.minutes}
                              type="button"
                              className={`quiz-choice ${selected ? "active" : ""}`}
                              aria-pressed={selected}
                              onClick={() =>
                                patchAnswers(
                                  opt.minutes === 0
                                    ? { hasCommute: false, commuteMinutes: 0 }
                                    : { hasCommute: true, commuteMinutes: opt.minutes },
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
                            Work overlaps with {flag.label} ({formatTime(flag.windowStart)} –{" "}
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
                        onClick={() => patchAnswers({ hasNap: true, napDuration: m })}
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
                        aria-pressed={answers.hasWorkout && answers.workoutDuration === m}
                        onClick={() => patchAnswers({ hasWorkout: true, workoutDuration: m })}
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
                        if (parsed !== null) patchAnswers({ workoutStart: parsed });
                      }}
                    />
                  </div>
                )}

                <div className="quiz-row">
                  <span className="quiz-label">
                    Iftar after Maghrib ({formatTime(prayers.Maghrib)})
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
                    Taraweeh after Isha ({formatTime(prayers.Isha)})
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

                {workOverlaps.length > 0 && (
                  <div className="quiz-flags" role="status">
                    {workOverlaps.map((flag) => (
                      <p key={flag.kind} className="quiz-flag">
                        Work overlaps with {flag.label} ({formatTime(flag.windowStart)} –{" "}
                        {formatTime(flag.windowEnd)}).
                      </p>
                    ))}
                  </div>
                )}

                <div className="quiz-summary-plain" aria-live="polite">
                  <div>
                    <span className="quiz-label">Personal time</span>
                    <div className="quiz-summary-val">{formatCompact(previewTimeline.meaningfulMinutes)}</div>
                  </div>
                  <div>
                    <span className="quiz-label">Total sleep</span>
                    <div className="quiz-summary-val">{formatCompact(previewTimeline.sleepMinutes)}</div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        <div className="quiz-live-preview" aria-live="polite">
          <div className="quiz-live-head">
            <span className="quiz-label">Your day so far</span>
            <span className="quiz-live-stats">
              <strong>{formatCompact(previewTimeline.meaningfulMinutes)}</strong> open ·{" "}
              {formatCompact(previewTimeline.sleepMinutes)} sleep
            </span>
          </div>
          <svg
            className="quiz-live-bar"
            viewBox="0 0 1440 16"
            preserveAspectRatio="none"
            role="img"
            aria-label={`Live preview: ${formatCompact(previewTimeline.meaningfulMinutes)} open time and ${formatCompact(previewTimeline.sleepMinutes)} sleep.`}
          >
            <rect x="0" y="2" width="1440" height="12" rx="6" fill="var(--bar-rail-fill)" />
            {liveBarPieces.map((p) => (
              <rect
                key={p.key}
                x={p.start + 1.5}
                y={p.isFree ? 1.5 : 3.5}
                width={Math.max(2, p.width - 3)}
                height={p.isFree ? 13 : 9}
                rx="4"
                fill={p.isFree ? "var(--dial-free-end)" : p.color}
                stroke={p.isFree ? "var(--dial-free-outline)" : "none"}
                strokeWidth={p.isFree ? 2 : 0}
              />
            ))}
          </svg>
        </div>

        <div className="quiz-footer">
          {step > 0 ? (
            <button type="button" className="quiz-nav-link" onClick={() => goToStep(step - 1)}>
              ← Back
            </button>
          ) : (
            <span />
          )}

          {step < STEPS.length - 1 ? (
            <button type="button" className="quiz-nav-next" onClick={() => goToStep(step + 1)}>
              Continue
            </button>
          ) : (
            <button type="button" className="quiz-nav-next" onClick={handleFinish}>
              {initialAnswers ? "Save changes" : "Build my day"}
            </button>
          )}
        </div>
      </div>

      <div className="quiz-skip-row">
        <button type="button" className="quiet-link quiz-skip" onClick={handleSkip} data-testid="button-skip-setup">
          {skipLabel}
        </button>
      </div>
    </div>
  );
}
