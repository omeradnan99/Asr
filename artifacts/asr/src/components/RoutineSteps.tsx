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
  step: number;
  a: QuizAnswers;
  p: PrayerTimes;
  patch: (v: Partial<QuizAnswers>) => void;
  workOverlaps: WorkOverlapFlag[];
  conflicts: { a: string; b: string; minutes: number }[];
}
export function RoutineSteps({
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
  const anchor = a.suhoorDuration ? "Suhoor" : "Fajr";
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
        <div>
          <Time
            primary
            label="Wake up"
            id="q-wake"
            value={a.wakeUp}
            change={(wakeUp) => patch({ wakeUp, autoWake: false })}
          />
          {a.autoWake ? (
            <p className="routine-note" role="status">
              {a.suhoorDuration
                ? `Automatic · ${a.suhoorDuration} min before Fajr`
                : "Automatic · At Fajr"}
            </p>
          ) : (
            <div className="wake-mode">
              <span>Custom time</span>
              <button onClick={() => patch({ autoWake: true })}>
                Use {anchor} · {formatTime(morning)}
              </button>
            </div>
          )}
          {sleepConflict && (
            <p className="quiz-flag" role="status">
              Sleep overlaps{" "}
              {sleepConflict.a === "Sleep" ? sleepConflict.b : sleepConflict.a}{" "}
              by {formatCompact(sleepConflict.minutes)}.
            </p>
          )}
        </div>
        <Option
          label="Suhoor"
          value={
            a.suhoorDuration ? range(morning, a.suhoorDuration) : "Skipped"
          }
        >
          <Durations
            label="Suhoor duration"
            values={[0, 30, 45, 60]}
            zero="Skip"
            value={a.suhoorDuration}
            change={(suhoorDuration) => patch({ suhoorDuration })}
          />
        </Option>
        <div className="routine-info">
          Fajr<span>{formatTime(p.Fajr)}</span>
        </div>
      </>
    );
  if (step === 2)
    return (
      <>
        <div className="quiz-choices" role="group" aria-label="Work">
          {["Workday", "Day off"].map((label, i) => (
            <button
              key={label}
              className={`quiz-choice ${a.hasWork === (i === 0) ? "active" : ""}`}
              aria-pressed={a.hasWork === (i === 0)}
              onClick={() => patch({ hasWork: i === 0 })}
            >
              {label}
            </button>
          ))}
        </div>
        {a.hasWork && (
          <>
            <div className="quiz-time-pair">
              <Time
                label="From"
                id="q-work-start"
                value={a.workStart}
                change={(workStart) => patch({ workStart })}
              />
              <Time
                label="To"
                id="q-work-end"
                value={a.workEnd}
                change={(workEnd) => patch({ workEnd })}
              />
            </div>
            <Option
              label="Commute each way"
              value={a.hasCommute ? `${a.commuteMinutes} min` : "None"}
            >
              <Durations
                commute
                label="Commute each way"
                values={[0, 15, 30, 45, 60, 90]}
                value={a.hasCommute ? a.commuteMinutes : 0}
                change={(commuteMinutes) =>
                  patch({ commuteMinutes, hasCommute: !!commuteMinutes })
                }
              />
            </Option>
            {workOverlaps.map((f) => (
              <p role="status" className="quiz-flag" key={f.kind}>
                Work overlaps with {f.label} ({formatTime(f.windowStart)} –{" "}
                {formatTime(f.windowEnd)}).
              </p>
            ))}
          </>
        )}
        <Option
          label="Midday nap"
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
              label="Nap starts"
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
        <div>
          <div className="routine-highlight">
            {range(iftar, a.iftarDuration)}
          </div>
          <p className="routine-note">
            Iftar after Maghrib · {formatTime(p.Maghrib)}
          </p>
        </div>
        <Option label="Iftar duration" value={`${a.iftarDuration} min`}>
          <Durations
            label="Iftar duration"
            values={[30, 45, 60]}
            value={a.iftarDuration}
            change={(iftarDuration) => patch({ iftarDuration })}
          />
        </Option>
        <Option
          label="Workout"
          value={
            a.hasWorkout
              ? `${a.workoutDuration} min · ${formatTime(a.workoutStart)}`
              : "None"
          }
        >
          <Durations
            label="Workout duration"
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
              label="Workout starts"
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
          {formatCompact(mod(a.wakeUp - a.bedtime))} overnight · Wake at{" "}
          {formatTime(a.wakeUp)}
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
      {conflicts.length > 0 && (
        <div className="quiz-flags" role="status">
          {conflicts.map((c, i) => (
            <p key={i} className="quiz-flag">
              {c.a} and {c.b} overlap by {formatCompact(c.minutes)}.
            </p>
          ))}
        </div>
      )}
    </>
  );
}
