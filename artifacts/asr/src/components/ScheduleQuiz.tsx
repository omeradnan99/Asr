import { useMemo, useState } from "react";
import { PRAYER_DURATION } from "../engine/activities";
import {
  CITIES,
  calculatePrayerTimes,
  defaultMethodForCoords,
  nearestCityLabel,
  type PrayerTimes,
} from "../engine/prayers";
import { buildScheduleFromQuiz, defaultQuizAnswers, type QuizAnswers } from "../engine/quiz";
import { buildTimeline } from "../engine/schedule";
import { formatCompact, formatTime, mod, parseClock, toClock } from "../engine/time";
import type { Commitment, JuristicSchool, PrayerMethod, Settings, UserLocation } from "../engine/types";

interface Props {
  settings: Settings;
  onComplete: (commitments: Commitment[], settingsPatch: Partial<Settings>) => void;
  onSkip: () => void;
}

const STEPS = [
  { id: "location", label: "Location & Prayers", title: "Where are you spending Ramadan?", sub: "We calculate local 15-minute prayer windows entirely on this device." },
  { id: "morning", label: "Pre-dawn", title: "How does your morning begin?", sub: "Suhoor sits right before Fajr so your pre-dawn stays unhurried." },
  { id: "midday", label: "Work & Midday", title: "What shapes the middle of your day?", sub: "Work automatically pauses for Dhuhr. Add an optional midday nap if you rest." },
  { id: "evening", label: "Afternoon & Iftar", title: "How do you move toward sunset?", sub: "Schedule an optional workout and set how long you take for Iftar after Maghrib." },
  { id: "night", label: "Night & Sleep", title: "How does your night close?", sub: "Anchor Taraweeh after Isha and protect your sleep target." },
] as const;

export function ScheduleQuiz({ settings, onComplete, onSkip }: Props) {
  const [step, setStep] = useState(0);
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

  const [answers, setAnswers] = useState<QuizAnswers>(() => defaultQuizAnswers(prayers));

  const patchAnswers = (patch: Partial<QuizAnswers>) =>
    setAnswers((cur) => ({ ...cur, ...patch }));

  const handleUseLocation = () => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setGeoStatus("Location detection is unavailable in this browser. Pick a city below.");
      return;
    }
    setGeoLoading(true);
    setGeoStatus("Detecting location…");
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
          napStart: mod(nextPrayers.Dhuhr + PRAYER_DURATION + 45),
          workoutStart: mod(nextPrayers.Asr + PRAYER_DURATION + 15),
        }));
        setGeoStatus(`Located near ${label}`);
        setGeoLoading(false);
      },
      () => {
        setGeoStatus("Could not access location. Choose a city below instead.");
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
      napStart: mod(nextPrayers.Dhuhr + PRAYER_DURATION + 45),
      workoutStart: mod(nextPrayers.Asr + PRAYER_DURATION + 15),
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

  const curStep = STEPS[step];

  const handleFinish = () => {
    onComplete(previewCommitments, {
      location,
      prayerMethod: method,
      juristicSchool: school,
    });
  };

  return (
    <div className="screen quiz-screen">
      <div className="quiz-topbar">
        <div className="quiz-steps" role="tablist" aria-label="Setup progress">
          {STEPS.map((s, i) => (
            <button
              key={s.id}
              type="button"
              className={`quiz-step-dot ${i === step ? "active" : i < step ? "done" : ""}`}
              onClick={() => setStep(i)}
              aria-label={`Step ${i + 1}: ${s.label}`}
              aria-current={i === step ? "step" : undefined}
            />
          ))}
        </div>
        <button type="button" className="quiet-link" onClick={onSkip}>
          Skip to timeline
        </button>
      </div>

      <div className="quiz-card">
        <div className="quiz-head">
          <span className="quiz-eyebrow">
            Step {step + 1} of {STEPS.length} · {curStep.label}
          </span>
          <h1 className="editorial-heading quiz-heading">{curStep.title}</h1>
          <p className="editorial-sub">{curStep.sub}</p>
        </div>

        <div className="quiz-body">
          {/* STEP 1: LOCATION & PRAYER TIMES */}
          {step === 0 && (
            <>
              <div className="quiz-location-row">
                <button
                  type="button"
                  className="glass-ghost"
                  onClick={handleUseLocation}
                  disabled={geoLoading}
                >
                  {geoLoading ? "Detecting…" : "Use my location"}
                </button>
                <select
                  className="glass-input glass-select"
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
              </div>
              {geoStatus && <p className="field-hint">{geoStatus}</p>}

              <div className="field">
                <span className="field-label">Juristic school (Asr & Dhuhr)</span>
                <div className="seg-group-row">
                  <button
                    type="button"
                    className={`seg-btn ${school === "standard" ? "active" : ""}`}
                    aria-pressed={school === "standard"}
                    onClick={() => setSchool("standard")}
                  >
                    Standard
                  </button>
                  <button
                    type="button"
                    className={`seg-btn ${school === "hanafi" ? "active" : ""}`}
                    aria-pressed={school === "hanafi"}
                    onClick={() => setSchool("hanafi")}
                  >
                    Hanafi
                  </button>
                </div>
                <p className="field-hint">
                  You can switch between Standard and Hanafi anytime in Preferences.
                </p>
              </div>

              <div className="prayer-strip" aria-label="Calculated 15-minute prayer windows">
                {(["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"] as const).map((name) => (
                  <div key={name} className="prayer-chip">
                    <span className="prayer-chip-name">{name}</span>
                    <span className="prayer-chip-time">{formatTime(prayers[name])}</span>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* STEP 2: PRE-DAWN & MORNING */}
          {step === 1 && (
            <>
              <div className="field">
                <span className="field-label">
                  Suhoor before Fajr ({formatTime(prayers.Fajr)})
                </span>
                <div className="seg-group-row">
                  {[0, 30, 45, 60].map((m) => (
                    <button
                      key={m}
                      type="button"
                      className={`seg-btn ${answers.suhoorDuration === m ? "active" : ""}`}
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

              <div className="field">
                <label htmlFor="q-wake">Wake-up time</label>
                <input
                  id="q-wake"
                  className="glass-input"
                  type="time"
                  value={toClock(answers.wakeUp)}
                  onChange={(e) => {
                    const parsed = parseClock(e.target.value);
                    if (parsed !== null) patchAnswers({ wakeUp: parsed });
                  }}
                />
                <p className="field-hint">
                  Fajr is scheduled as a 15-minute window at {formatTime(prayers.Fajr)}.
                </p>
              </div>
            </>
          )}

          {/* STEP 3: WORK & MIDDAY */}
          {step === 2 && (
            <>
              <div className="toggle-row">
                <div>
                  <div className="toggle-title">Work</div>
                  <div className="toggle-sub">Automatically pauses for 15-minute Dhuhr ({formatTime(prayers.Dhuhr)}).</div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={answers.hasWork}
                  className={`glass-switch ${answers.hasWork ? "on" : ""}`}
                  onClick={() => patchAnswers({ hasWork: !answers.hasWork })}
                >
                  <span className="glass-switch-thumb" />
                </button>
              </div>

              {answers.hasWork && (
                <div className="two-col">
                  <div className="field">
                    <label htmlFor="q-work-start">Work start</label>
                    <input
                      id="q-work-start"
                      className="glass-input"
                      type="time"
                      value={toClock(answers.workStart)}
                      onChange={(e) => {
                        const parsed = parseClock(e.target.value);
                        if (parsed !== null) patchAnswers({ workStart: parsed });
                      }}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="q-work-end">Work end</label>
                    <input
                      id="q-work-end"
                      className="glass-input"
                      type="time"
                      value={toClock(answers.workEnd)}
                      onChange={(e) => {
                        const parsed = parseClock(e.target.value);
                        if (parsed !== null) patchAnswers({ workEnd: parsed });
                      }}
                    />
                  </div>
                </div>
              )}

              <div className="toggle-row">
                <div>
                  <div className="toggle-title">Midday Nap</div>
                  <div className="toggle-sub">Counts toward your protected sleep target.</div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={answers.hasNap}
                  className={`glass-switch ${answers.hasNap ? "on" : ""}`}
                  onClick={() => patchAnswers({ hasNap: !answers.hasNap })}
                >
                  <span className="glass-switch-thumb" />
                </button>
              </div>

              {answers.hasNap && (
                <div className="two-col">
                  <div className="field">
                    <label htmlFor="q-nap-start">Nap start</label>
                    <input
                      id="q-nap-start"
                      className="glass-input"
                      type="time"
                      value={toClock(answers.napStart)}
                      onChange={(e) => {
                        const parsed = parseClock(e.target.value);
                        if (parsed !== null) patchAnswers({ napStart: parsed });
                      }}
                    />
                  </div>
                  <div className="field">
                    <span className="field-label">Duration</span>
                    <div className="seg-group-row">
                      {[30, 60, 90].map((m) => (
                        <button
                          key={m}
                          type="button"
                          className={`seg-btn ${answers.napDuration === m ? "active" : ""}`}
                          onClick={() => patchAnswers({ napDuration: m })}
                        >
                          {m}m
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {/* STEP 4: AFTERNOON & IFTAR */}
          {step === 3 && (
            <>
              <div className="toggle-row">
                <div>
                  <div className="toggle-title">Workout</div>
                  <div className="toggle-sub">Flexible by default around Asr ({formatTime(prayers.Asr)}).</div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={answers.hasWorkout}
                  className={`glass-switch ${answers.hasWorkout ? "on" : ""}`}
                  onClick={() => patchAnswers({ hasWorkout: !answers.hasWorkout })}
                >
                  <span className="glass-switch-thumb" />
                </button>
              </div>

              {answers.hasWorkout && (
                <div className="two-col">
                  <div className="field">
                    <label htmlFor="q-wo-start">Workout start</label>
                    <input
                      id="q-wo-start"
                      className="glass-input"
                      type="time"
                      value={toClock(answers.workoutStart)}
                      onChange={(e) => {
                        const parsed = parseClock(e.target.value);
                        if (parsed !== null) patchAnswers({ workoutStart: parsed });
                      }}
                    />
                  </div>
                  <div className="field">
                    <span className="field-label">Duration</span>
                    <div className="seg-group-row">
                      {[30, 45, 60].map((m) => (
                        <button
                          key={m}
                          type="button"
                          className={`seg-btn ${answers.workoutDuration === m ? "active" : ""}`}
                          onClick={() => patchAnswers({ workoutDuration: m })}
                        >
                          {m}m
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              <div className="field">
                <span className="field-label">
                  Iftar right after Maghrib ({formatTime(prayers.Maghrib)})
                </span>
                <div className="seg-group-row">
                  {[30, 45, 60].map((m) => (
                    <button
                      key={m}
                      type="button"
                      className={`seg-btn ${answers.iftarDuration === m ? "active" : ""}`}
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
              <div className="field">
                <span className="field-label">
                  Taraweeh after Isha ({formatTime(prayers.Isha)})
                </span>
                <div className="seg-group-row">
                  {[0, 45, 60, 75, 90].map((m) => (
                    <button
                      key={m}
                      type="button"
                      className={`seg-btn ${answers.taraweehDuration === m ? "active" : ""}`}
                      aria-pressed={answers.taraweehDuration === m}
                      onClick={() => patchAnswers({ taraweehDuration: m })}
                    >
                      {m === 0 ? "Skip" : `${m}m`}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field">
                <label htmlFor="q-bed">Bedtime (Sleep)</label>
                <input
                  id="q-bed"
                  className="glass-input"
                  type="time"
                  value={toClock(answers.bedtime)}
                  onChange={(e) => {
                    const parsed = parseClock(e.target.value);
                    if (parsed !== null) patchAnswers({ bedtime: parsed });
                  }}
                />
              </div>

              <div className="quiz-summary" aria-live="polite">
                <div>
                  <span className="quiz-summary-label">Available personal time</span>
                  <div className="quiz-summary-val">{formatCompact(previewTimeline.meaningfulMinutes)}</div>
                </div>
                <div>
                  <span className="quiz-summary-label">Total sleep</span>
                  <div className="quiz-summary-val">{formatCompact(previewTimeline.sleepMinutes)}</div>
                </div>
              </div>
            </>
          )}
        </div>

        <div className="quiz-footer">
          {step > 0 ? (
            <button type="button" className="glass-ghost" onClick={() => setStep((s) => s - 1)}>
              Back
            </button>
          ) : (
            <span />
          )}

          {step < STEPS.length - 1 ? (
            <button type="button" className="glass-primary" onClick={() => setStep((s) => s + 1)}>
              Continue
            </button>
          ) : (
            <button type="button" className="glass-primary" onClick={handleFinish}>
              Build my day
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
