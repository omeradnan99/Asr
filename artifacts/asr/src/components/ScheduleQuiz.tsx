import { RoutineSteps } from "./RoutineSteps";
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
  restoreMorning,
  defaultQuizAnswers,
  detectWorkOverlaps,
  type QuizAnswers,
} from "../engine/quiz";
import { buildTimeline } from "../engine/schedule";
import { formatCompact, formatTime, formatRange, mod } from "../engine/time";
import type {
  Commitment,
  JuristicSchool,
  PrayerMethod,
  Settings,
  UserLocation,
} from "../engine/types";

interface Props {
  date?: Date;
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
    title: "Which city are you in?",
  },
  {
    id: "morning",
    label: "Suhoor & Fajr",
    caption: "Morning",
    icon: "sunrise",
    title: "How long do you need for Suhoor?",
  },
  {
    id: "midday",
    label: "Work, school & naps",
    caption: "Daytime",
    icon: "work",
    title: "Do you have work or school?",
  },
  {
    id: "evening",
    label: "Iftar & exercise",
    caption: "Evening",
    icon: "sunset",
    title: "How long do you need for Iftar?",
  },
  {
    id: "night",
    label: "Bedtime & Taraweeh",
    caption: "Night",
    icon: "bed",
    title: "When do you go to bed?",
  },
] as const;

export function ScheduleQuiz({
  date,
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
        date,
        lat: location.lat,
        lng: location.lng,
        tz: location.tz,
        method,
        school,
      }),
    [date, location.lat, location.lng, location.tz, method, school],
  );

  const [answers, setAnswers] = useState<QuizAnswers>(() =>
    initialAnswers
      ? restoreMorning(initialAnswers, prayers)
      : defaultQuizAnswers(prayers),
  );

  const workOverlaps = useMemo(
    () => detectWorkOverlaps(answers, prayers),
    [answers, prayers],
  );

  const patchAnswers = (patch: Partial<QuizAnswers>) =>
    setAnswers((cur) => restoreMorning({ ...cur, ...patch }, prayers));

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
      ...restoreMorning(cur, next),
      prayerDuration: duration,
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
      calculatePrayerTimes({ date, ...location, method, school: value }),
    );
  };

  function selectLocation(next: UserLocation, nextMethod: PrayerMethod) {
    setLocation(next);
    setMethod(nextMethod);
    updateSuggestions(
      calculatePrayerTimes({ date, ...next, method: nextMethod, school }),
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
  const invalidHours = answers.hasWork && answers.workStart === answers.workEnd;
  const invalidSleep = answers.wakeUp === answers.bedtime;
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
                    <span className="quiz-label">
                      Which Asr time do you follow?
                    </span>
                    <div className="quiz-choices">
                      <button
                        type="button"
                        className={`quiz-choice ${school === "standard" ? "active" : ""}`}
                        aria-pressed={school === "standard"}

                        onClick={() => changeSchool("standard")}
                      >
                        Standard
                        <small>
                          {formatTime(
                            calculatePrayerTimes({
                              date,
                              ...location,
                              method,
                              school: "standard",
                            }).Asr,
                          )}
                        </small>
                      </button>
                      <button
                        type="button"
                        className={`quiz-choice ${school === "hanafi" ? "active" : ""}`}
                        aria-pressed={school === "hanafi"}

                        onClick={() => changeSchool("hanafi")}
                      >
                        Hanafi
                        <small>
                          {formatTime(
                            calculatePrayerTimes({
                              date,
                              ...location,
                              method,
                              school: "hanafi",
                            }).Asr,
                          )}
                        </small>
                      </button>
                    </div>
                  </div>

                  <div className="quiz-row">
                    <span className="quiz-label">
                      How long do you need for each prayer?
                    </span>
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

          {step > 0 && (
            <RoutineSteps
              step={step}
              a={answers}
              p={prayers}
              patch={patchAnswers}
              workOverlaps={workOverlaps}
              conflicts={previewTimeline.conflicts}
              goToStep={goToStep}
            />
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
            disabled={
              (step === 2 && invalidHours) ||
              (step === 4 && (invalidHours || invalidSleep))
            }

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
                : "Create my plan"}{" "}
            <ControlIcon name="arrow" />
          </button>
        </div>
      </div>
      {confirming && (
        <Confirm
          title="Replace your schedule?"
          message="Your new plan will replace your old one, including any tasks you added or changed."
          action="Replace schedule"
          onConfirm={handleFinish}
          onClose={() => setConfirming(false)}
        />
      )}
      {step > 0 && (
        <details
          key={step}
          className="quiz-live-preview"
          aria-live="polite"
          data-testid="status-day-estimate"
        >
          <summary className="quiz-live-head">
            See my day <ControlIcon name="chevron" />
          </summary>
          <div className="day-review">
            <p>
              {formatCompact(previewTimeline.meaningfulMinutes)} free ·{" "}
              {formatCompact(previewTimeline.sleepMinutes)} sleep
            </p>
            {[...previewCommitments]
              .sort(
                (a, b) =>
                  mod(a.start - answers.wakeUp) - mod(b.start - answers.wakeUp),
              )
              .map((item) => (
                <div key={item.id}>
                  <span>
                    {item.name === "Commute"
                      ? "Travel"
                      : item.name === "Workout"
                        ? "Exercise"
                        : item.name}
                  </span>
                  <span>{formatRange(item.start, item.end)}</span>
                </div>
              ))}
          </div>
        </details>
      )}
    </div>
  );
}
