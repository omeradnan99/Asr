import type { ReactNode } from "react";
import type { QuizAnswers, WorkOverlapFlag } from "../engine/quiz";
import { morningStart } from "../engine/quiz";
import type { PrayerTimes } from "../engine/prayers";
import {
  formatTime,
  mod,
  parseClock,
  toClock,
  formatCompact,
} from "../engine/time";
import { ControlIcon } from "./ControlIcon";

function Option({
  label,
  value,
  children,
}: {
  label: string;
  value: string;
  children: ReactNode;
}) {
  return (
    <details className="routine-option">
      <summary>
        {label}
        <span>
          {value}
          <ControlIcon name="chevron" />
        </span>
      </summary>
      <div className="routine-fields">{children}</div>
    </details>
  );
}
function Time({
  id,
  label,
  value,
  change,
  primary = false,
}: {
  id: string;
  label: string;
  value: number;
  change: (v: number) => void;
  primary?: boolean;
}) {
  return (
    <div className={primary ? "routine-primary" : "routine-time"}>
      <label className={primary ? "sr-only" : "quiz-label"} htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className="quiz-bare-time"
        type="time"
        required
        value={toClock(value)}
        onChange={(e) => {
          const t = parseClock(e.target.value);
          if (t !== null) change(t);
        }}
        onBlur={(e) => {
          if (!e.target.value) e.target.value = toClock(value);
        }}
      />
    </div>
  );
}
function Durations({
  label,
  values,
  value,
  change,
  zero = "None",
  commute = false,
}: {
  label: string;
  values: number[];
  value: number;
  change: (m: number) => void;
  zero?: string;
  commute?: boolean;
}) {
  return (
    <div className="quiz-choices" role="group" aria-label={label}>
      {values.map((m) => (
        <button
          key={m}
          type="button"
          data-testid={commute ? `button-commute-${m}` : undefined}
          aria-pressed={value === m}
          className={`quiz-choice ${m === value ? "active" : ""}`}
          onClick={() => change(m)}
        >
          {m ? `${m} min` : zero}
        </button>
      ))}
    </div>
  );
}
interface Props {
  goToStep: (step: number) => void;
  step: number;
  a: QuizAnswers;
  p: PrayerTimes;
  patch: (v: Partial<QuizAnswers>) => void;
  workOverlaps: WorkOverlapFlag[];
  conflicts: { a: string; b: string; minutes: number }[];
}
export function RoutineSteps({
  goToStep,
  step,
  a,
  p,
  patch,
  workOverlaps,
  conflicts,
}: Props) {
  const range = (start: number, length: number) =>
    `${formatTime(start)} – ${formatTime(start + length)}`;
  const morning = morningStart(p, a.suhoorDuration);
  const activity = a.dayActivity ?? "Work";
  const invalidHours = a.hasWork && a.workStart === a.workEnd;
  const sleepConflict = conflicts.find(
    (c) =>
      [c.a, c.b].includes("Sleep") &&
      [c.a, c.b].some((n) => n === "Suhoor" || n === "Fajr"),
  );
  const iftar = mod(p.Maghrib + a.prayerDuration),
    taraweeh = mod(p.Isha + a.prayerDuration);
  if (step === 1)
    return (
      <>
        <div className="quiz-row">
          <Durations
            label="Suhoor duration"
            values={[0, 30, 45, 60]}
            zero="Skip"
            value={a.suhoorDuration}
            change={(suhoorDuration) => patch({ suhoorDuration })}
          />
        </div>
        <div aria-live="polite" className="routine-result">
          <p>{a.suhoorDuration ? "Wake up at" : "Wake up at Fajr"}</p>
          <div className="routine-highlight">{formatTime(morning)}</div>
          {a.suhoorDuration > 0 && (
            <p>Finish eating by Fajr at {formatTime(p.Fajr)}.</p>
          )}
          {sleepConflict && (
            <p className="quiz-flag">
              Your sleep and morning plans clash.{" "}
              <button className="inline-action" onClick={() => goToStep(4)}>
                Change bedtime
              </button>
            </p>
          )}
        </div>
      </>
    );
  if (step === 2)
    return (
      <>
        <div className="quiz-choices" role="group" aria-label="Work or school">
          {(["Work", "School", "No work"] as const).map((label) => {
            const selected = a.hasWork
              ? label === activity
              : label === "No work";
            return (
              <button
                key={label}
                className={`quiz-choice ${selected ? "active" : ""}`}
                aria-pressed={selected}
                onClick={() =>
                  patch(
                    label === "No work"
                      ? { hasWork: false }
                      : { hasWork: true, dayActivity: label },
                  )
                }
              >
                {label}
              </button>
            );
          })}
        </div>
        {a.hasWork && (
          <>
            <div className="quiz-time-pair">
              <Time
                label={`${activity} starts`}
                id="q-work-start"
                value={a.workStart}
                change={(workStart) => patch({ workStart })}
              />
              <Time
                label={`${activity} ends`}
                id="q-work-end"
                value={a.workEnd}
                change={(workEnd) => patch({ workEnd })}
              />
            </div>
            {invalidHours ? (
              <p role="alert" className="quiz-flag">
                Pick a different end time or choose No work.
              </p>
            ) : (
              a.workEnd < a.workStart && (
                <p className="routine-note">{activity} ends the next day.</p>
              )
            )}
            <Option
              label="Travel each way"
              value={a.hasCommute ? `${a.commuteMinutes} min` : "None"}
            >
              <Durations
                commute
                label="Travel each way"
                values={[0, 15, 30, 45, 60, 90]}
                value={a.hasCommute ? a.commuteMinutes : 0}
                change={(commuteMinutes) =>
                  patch({ commuteMinutes, hasCommute: !!commuteMinutes })
                }
              />
            </Option>
            {workOverlaps.map((f) => (
              <p role="status" className="quiz-flag" key={f.kind}>
                {activity}
                {a.hasCommute ? " or travel" : ""} takes up time for{" "}
                {f.label.replace(" / ", " and ")} ({formatTime(f.windowStart)} –{" "}
                {formatTime(f.windowEnd)}).
              </p>
            ))}
          </>
        )}
        <Option
          label="Nap"
          value={
            a.hasNap
              ? `${a.napDuration} min · ${formatTime(a.napStart)}`
              : "None"
          }
        >
          <Durations
            label="Nap duration"
            values={[0, 30, 60, 90]}
            value={a.hasNap ? a.napDuration : 0}
            change={(m) =>
              patch({ hasNap: !!m, napDuration: m || a.napDuration })
            }
          />
          {a.hasNap && (
            <Time
              id="q-nap-start"
              label="Start time"
              value={a.napStart}
              change={(napStart) => patch({ napStart })}
            />
          )}
        </Option>
      </>
    );
  if (step === 3)
    return (
      <>
        <Durations
          label="Time for Iftar"
          values={[30, 45, 60]}
          value={a.iftarDuration}
          change={(iftarDuration) => patch({ iftarDuration })}
        />
        <div className="routine-result" aria-live="polite">
          <p>Maghrib prayer at {formatTime(p.Maghrib)}</p>
          <p>Meal after prayer</p>
          <div className="routine-highlight">
            {range(iftar, a.iftarDuration)}
          </div>
        </div>
        <Option
          label="Exercise"
          value={
            a.hasWorkout
              ? `${a.workoutDuration} min · ${formatTime(a.workoutStart)}`
              : "None"
          }
        >
          <Durations
            label="Exercise time"
            values={[0, 30, 45, 60]}
            value={a.hasWorkout ? a.workoutDuration : 0}
            change={(m) =>
              patch({
                hasWorkout: !!m,
                workoutDuration: m || a.workoutDuration,
              })
            }
          />
          {a.hasWorkout && (
            <Time
              id="q-wo-start"
              label="Start time"
              value={a.workoutStart}
              change={(workoutStart) => patch({ workoutStart })}
            />
          )}
        </Option>
      </>
    );
  return (
    <>
      <div>
        <Time
          primary
          label="Bedtime"
          id="q-bed"
          value={a.bedtime}
          change={(bedtime) => patch({ bedtime })}
        />
        <p className="routine-note">
          {a.wakeUp === a.bedtime
            ? "Choose a bedtime different from when you wake up."
            : `Wake up at ${formatTime(a.wakeUp)} · ${formatCompact(mod(a.wakeUp - a.bedtime))} of sleep`}
        </p>
      </div>
      <Option
        label="Taraweeh"
        value={
          a.taraweehDuration
            ? `${a.taraweehDuration} min · ${formatTime(taraweeh)}`
            : "Skipped"
        }
      >
        <p className="routine-note">After Isha · {formatTime(p.Isha)}</p>
        <Durations
          label="Taraweeh duration"
          values={[0, 45, 60, 75, 90]}
          zero="Skip"
          value={a.taraweehDuration}
          change={(taraweehDuration) => patch({ taraweehDuration })}
        />
      </Option>
      {invalidHours && (
        <p className="quiz-flag">
          {activity} starts and ends at the same time.{" "}
          <button className="inline-action" onClick={() => goToStep(2)}>
            Change hours
          </button>
        </p>
      )}
      {conflicts.length > 0 && (
        <div className="quiz-flags" role="status">
          {scheduleWarnings(conflicts).map(({ target, message, link }) => (
            <p className="quiz-flag" key={target}>
              {message}{" "}
              {target !== 4 && (
                <button
                  className="inline-action"
                  onClick={() => goToStep(target)}
                >
                  {link}
                </button>
              )}
            </p>
          ))}
        </div>
      )}
    </>
  );
}

// A single trip can overlap both prayer and a meal. Offer one fix per step.
function scheduleWarnings(conflicts: Props["conflicts"]) {
  const groups = new Map<number, Set<string>>();
  const links = [
    "Check prayer times",
    "Change Suhoor",
    "Change hours",
    "Change evening plans",
    "",
  ];
  for (const { a, b } of conflicts) {
    const names = [a, b];
    const has = (...options: string[]) =>
      names.some((n) => options.includes(n));
    const target = has("Workout")
      ? 3
      : has("Work", "School", "Commute", "Midday Nap")
        ? 2
        : has("Sleep", "Taraweeh")
          ? 4
          : has("Iftar")
            ? 3
            : has("Suhoor")
              ? 1
              : 0;
    const labels = groups.get(target) ?? new Set<string>();
    for (const name of names)
      labels.add(
        name === "Commute" ? "travel" : name === "Workout" ? "exercise" : name,
      );
    groups.set(target, labels);
  }
  return Array.from(groups, ([target, labels]) => ({
    target,
    message: `Times overlap: ${Array.from(labels).join(", ")}.`,
    link: links[target],
  }));
}
