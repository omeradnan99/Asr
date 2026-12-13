import { fitsOpening } from "../engine/today";
import { Confirm, Modal } from "./Modal";
import { useState } from "react";
import {
  ACTIVITIES,
  EXTRAS,
  ACTIVITY_MAP,
  PRAYER_DURATION,
  WINDOW_TASKS,
  getActivityDef,
  getSalahBlockReason,
  isWindowTask,
  type ActivityName,
  type SalahBlockReason,
} from "../engine/activities";
import { flexSpan, withinPermittedRange } from "../engine/schedule";
import {
  formatDuration,
  formatRange,
  mod,
  parseClock,
  spanMinutes,
  toClock,
} from "../engine/time";
import type { Commitment } from "../engine/types";
import type { SkyAnchors } from "../sky";

interface Props {
  duha?: { start: number; end: number } | null;
  initial: Commitment | null;
  mode?: "schedule" | "window";
  anchors: SkyAnchors;
  existingCommuteMinutes?: number;
  defaultStart?: number;
  defaultEnd?: number;
  onSave: (c: Commitment, options?: { commuteMinutes?: number | null }) => void;
  onRemove?: (id: string) => void;
  onCancel: () => void;
}

const newId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `c-${Date.now()}-${Math.random().toString(16).slice(2)}`;

function salahBlockMessage(
  reason: SalahBlockReason,
  anchors: SkyAnchors,
): string {
  if (reason === "before_dhuhr") {
    return `Salah is blocked 30 min before Dhuhr (${formatRange(mod(anchors.dhuhr - 30), anchors.dhuhr)}).`;
  }
  if (reason === "between_dhuhr_and_asr") {
    return `Salah is blocked between Dhuhr and Asr (${formatRange(anchors.dhuhr, anchors.asr)}).`;
  }
  return `Salah is blocked 30 min before Dhuhr and between Dhuhr and Asr (${formatRange(mod(anchors.dhuhr - 30), anchors.asr)}).`;
}

export function CommitmentSheet({
  duha,
  initial,
  mode,
  anchors,
  existingCommuteMinutes,
  defaultStart,
  defaultEnd,
  onSave,
  onRemove,
  onCancel,
}: Props) {
  const isWindowMode =
    mode === "window" || (initial !== null && isWindowTask(initial.name));
  const bounded =
    isWindowMode &&
    !initial &&
    defaultStart !== undefined &&
    defaultEnd !== undefined;
  const windowEnd = bounded
    ? defaultStart + (spanMinutes(defaultStart, defaultEnd) || 1440)
    : 0;
  const duhaStart =
    duha && bounded ? Math.max(duha.start, defaultStart) : duha?.start;
  const choices = isWindowMode
    ? [
        ...WINDOW_TASKS,
        ...ACTIVITIES.filter(
          (a) => a.name === "Workout" || a.name === "Midday Nap",
        ),
        ...EXTRAS,
      ].filter(
        (a) =>
          a.name !== "Ishraq/Duha" ||
          (duha &&
            duhaStart !== undefined &&
            duhaStart < Math.min(duha.end, windowEnd)),
      )
    : ACTIVITIES.filter((a) => !a.isPrayer || initial?.name === a.name);
  const [custom, setCustom] = useState(
    initial && !Object.hasOwn(ACTIVITY_MAP, initial.name) ? initial.name : "",
  );
  const initialDef = initial
    ? getActivityDef(initial.name)
    : isWindowMode
      ? WINDOW_TASKS[0] // Dhikr
      : ACTIVITIES[3]; // Work
  const [activityName, setActivityName] = useState<ActivityName>(
    initialDef.name,
  );

  const initStart = initial?.start ?? defaultStart ?? initialDef.defaultStart;
  const initEnd = initialDef.isPrayer
    ? (initial?.end ?? initStart)
    : (initial?.end ??
      (bounded && defaultEnd === defaultStart
        ? mod(initStart + 30)
        : defaultEnd) ??
      mod(initStart + initialDef.defaultDuration));

  const [start, setStart] = useState(toClock(initStart));
  const [end, setEnd] = useState(toClock(initEnd));
  const [flexible, setFlexible] = useState(
    initialDef.isPrayer ? false : (initial?.flexible ?? false),
  );
  const [earliest, setEarliest] = useState(
    toClock(initial?.earliest ?? mod(initStart - 60)),
  );
  const [latest, setLatest] = useState(
    toClock(initial?.latest ?? mod(initEnd + 60)),
  );
  const [hasCommute, setHasCommute] = useState(
    Boolean(existingCommuteMinutes && existingCommuteMinutes > 0),
  );
  const [commuteMinutes, setCommuteMinutes] = useState(
    existingCommuteMinutes && existingCommuteMinutes > 0
      ? existingCommuteMinutes
      : 30,
  );
  const [error, setError] = useState("");

  const [removing, setRemoving] = useState(false);

  const activeDef = getActivityDef(activityName);
  const isPrayer = activeDef.isPrayer;
  const isDuha = activityName === "Ishraq/Duha";
  const duhaHint = duha
    ? `Available ${formatRange(duha.start, duha.end)} · 15 min after sunrise until 10 min before solar noon.`
    : duha === null
      ? "No safe sunrise window for this date and location."
      : "Choose your city in Preferences first to calculate local times.";
  const isWork =
    !isWindowMode && (activeDef.name === "Work" || activeDef.name === "School");

  const s = parseClock(start);
  const rawE = parseClock(end);
  const effectiveEnd = rawE;
  const duration =
    s !== null && effectiveEnd !== null ? spanMinutes(s, effectiveEnd) : 0;

  const salahBlockReason =
    isWindowMode && s !== null && effectiveEnd !== null && duration > 0
      ? getSalahBlockReason(s, effectiveEnd, anchors)
      : null;

  const selectActivity = (name: ActivityName) => {
    if (name === "Salah" && salahBlockReason !== null) return;
    const def = getActivityDef(name);
    setActivityName(name);
    setError("");
    if (name === "Ishraq/Duha") {
      setFlexible(false);
      if (duha) {
        const candidate = duhaStart ?? duha.start;
        const begin =
          candidate >= duha.start && candidate < duha.end
            ? candidate
            : duha.start;
        setStart(toClock(begin));
        setEnd(
          toClock(
            Math.min(
              duha.end,
              begin + 15,
              defaultEnd && defaultEnd > begin ? defaultEnd : duha.end,
            ),
          ),
        );
      }
    } else if (def.isPrayer) {
      setFlexible(false);
      const curStart = s ?? def.defaultStart;
      setStart(toClock(curStart));
      setEnd(toClock(mod(curStart + (isPrayer ? duration : PRAYER_DURATION))));
    } else if (!isWindowMode && !initial && defaultStart === undefined) {
      // When adding fresh, suggest sensible default times for the chosen activity
      setStart(toClock(def.defaultStart));
      setEnd(toClock(mod(def.defaultStart + def.defaultDuration)));
    } else if (!isWindowMode && s !== null && duration === 0) {
      setEnd(toClock(mod(s + def.defaultDuration)));
    }
  };

  function handleSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    if (s === null) return setError("Enter a valid start time.");
    if (effectiveEnd === null) return setError("Enter a valid end time.");
    if (!isPrayer && duration === 0)
      return setError("Start and end must be different times.");
    if (bounded && !fitsOpening(s, effectiveEnd, defaultStart, defaultEnd))
      return setError(
        `Choose a time within ${defaultStart === defaultEnd ? "All day" : formatRange(defaultStart, defaultEnd)}.`,
      );
    if (activityName === "Salah" && salahBlockReason !== null) {
      return setError(salahBlockMessage(salahBlockReason, anchors));
    }

    if (
      isDuha &&
      (!duha || s < duha.start || effectiveEnd > duha.end || s >= effectiveEnd)
    )
      return setError(
        "Choose a start and end within the available prayer time.",
      );
    if (activityName === "Custom") {
      if (!custom.trim()) return setError("Give this activity a name.");
      if (
        Object.keys(ACTIVITY_MAP).some(
          (n) => n.toLowerCase() === custom.trim().toLowerCase(),
        )
      )
        return setError(
          "That name is already in the planner. Choose a different name.",
        );
    }
    const commitment: Commitment = {
      id: initial?.id ?? newId(),
      name: activityName === "Custom" ? custom.trim() : activeDef.name,
      category: activeDef.category,
      start: s,
      end: effectiveEnd,
      flexible: isPrayer || isDuha ? false : flexible,
    };

    if (!isPrayer && !isDuha && flexible) {
      const a = parseClock(earliest);
      const b = parseClock(latest);
      if (a === null || b === null)
        return setError("Enter the earliest start and latest finish.");
      commitment.earliest = a;
      commitment.latest = b;
      if (flexSpan(commitment) < duration)
        return setError("Permitted range is shorter than the session.");
      if (!withinPermittedRange(commitment))
        return setError("Start and end must sit within the permitted range.");
    }

    onSave(
      commitment,
      isWork
        ? { commuteMinutes: hasCommute ? commuteMinutes : null }
        : undefined,
    );
  }

  return (
    <Modal titleId="sheet-title" onClose={onCancel}>
      <div className="sheet-handle" aria-hidden="true" />
      <div className="sheet-header">
        <h2 id="sheet-title" className="sheet-title">
          {isWindowMode
            ? initial
              ? "Edit task"
              : "What would you like to do?"
            : initial
              ? "Edit session"
              : "Add to my day"}
        </h2>
        <button
          type="button"
          className="sheet-close"
          onClick={onCancel}
          aria-label="Close"
        >
          ×
        </button>
      </div>

      <form className="sheet-form" onSubmit={handleSubmit} noValidate>
        {bounded && (
          <p className="field-hint">
            {defaultStart === defaultEnd
              ? "All day"
              : formatRange(defaultStart, defaultEnd)}{" "}
            · {formatDuration(windowEnd - defaultStart)} available
          </p>
        )}
        <div className="field">
          <span className="field-label">
            {isWindowMode ? "Task" : "Activity"}
          </span>
          {!isWindowMode && initial ? (
            <select
              className="glass-input glass-select"
              aria-label="Activity"
              data-testid="select-activity"
              value={activityName}
              onChange={(event) =>
                selectActivity(event.target.value as ActivityName)
              }
            >
              {choices.map((a) => (
                <option key={a.name} value={a.name}>
                  {a.name}
                </option>
              ))}
            </select>
          ) : (
            <div
              className="activity-grid"
              role="group"
              aria-label={isWindowMode ? "Choose task" : "Choose activity"}
            >
              {choices.map((a) => {
                const active = activityName === a.name;
                const blocked = a.name === "Salah" && salahBlockReason !== null;
                return (
                  <button
                    key={a.name}
                    type="button"
                    className={`activity-pill ${active ? "active" : ""} ${blocked ? "is-blocked" : ""}`}
                    aria-pressed={active}
                    disabled={blocked}
                    data-testid={`button-activity-${a.name}`}
                    onClick={() => !active && selectActivity(a.name)}
                  >
                    <span>
                      {isWindowMode && a.name === "Workout"
                        ? "Exercise"
                        : isWindowMode && a.name === "Midday Nap"
                          ? "Nap"
                          : a.name}
                    </span>
                    {blocked && <span className="blocked-tag">Blocked</span>}
                  </button>
                );
              })}
            </div>
          )}
          {activityName === "Salah" && salahBlockReason !== null && (
            <p className="field-hint">
              {salahBlockMessage(salahBlockReason, anchors)}
            </p>
          )}
        </div>

        {activityName === "Custom" && (
          <div className="field">
            <label htmlFor="custom-name">Activity name</label>
            <input
              className="glass-input"
              id="custom-name"
              value={custom}
              placeholder="e.g. Visit Grandma"
              maxLength={80}
              onChange={(e) => {
                setCustom(e.target.value);
                setError("");
              }}
            />
          </div>
        )}
        {isDuha && (
          <p className="field-hint" role="status">
            {duhaHint}
          </p>
        )}
        {isPrayer ? (
          <>
            <div className="two-col">
              <div className="field">
                <label htmlFor="c-start">Start</label>
                <input
                  id="c-start"
                  className="glass-input"
                  type="time"
                  value={start}
                  onChange={(x) => {
                    const nextS = parseClock(x.target.value);
                    setStart(x.target.value);
                    if (nextS !== null && s !== null && effectiveEnd !== null) {
                      setEnd(
                        toClock(mod(nextS + spanMinutes(s, effectiveEnd))),
                      );
                    }
                  }}
                />
              </div>
              <div className="field">
                <label htmlFor="c-end">End</label>
                <input
                  id="c-end"
                  className="glass-input"
                  type="time"
                  value={end}
                  onChange={(x) => {
                    setEnd(x.target.value);
                    setError("");
                  }}
                />
              </div>
            </div>

            <div className="field">
              <span className="field-label">Duration</span>
              <div className="prayer-dur-choices">
                {[0, 5, 10, 15, 20, 30].map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={`activity-pill ${duration === m ? "active" : ""}`}
                    aria-pressed={duration === m}
                    onClick={() => {
                      if (s !== null) setEnd(toClock(mod(s + m)));
                    }}
                  >
                    <span>{m === 0 ? "0 min" : `${m} min`}</span>
                  </button>
                ))}
              </div>
            </div>

            {s !== null && effectiveEnd !== null && (
              <p className="field-hint">
                {duration === 0
                  ? "0 minutes · prayer time marker only (does not block open time)"
                  : `${formatDuration(duration)} · ${formatRange(s, effectiveEnd)}`}
              </p>
            )}
          </>
        ) : (
          <>
            <div className="two-col">
              <div className="field">
                <label htmlFor="c-start">Start</label>
                <input
                  id="c-start"
                  className="glass-input"
                  type="time"
                  min={isDuha && duha ? toClock(duha.start) : undefined}
                  max={isDuha && duha ? toClock(duha.end) : undefined}
                  value={start}
                  onChange={(x) => {
                    setStart(x.target.value);
                    setError("");
                  }}
                />
              </div>
              <div className="field">
                <label htmlFor="c-end">End</label>
                <input
                  id="c-end"
                  className="glass-input"
                  type="time"
                  min={isDuha && duha ? toClock(duha.start) : undefined}
                  max={isDuha && duha ? toClock(duha.end) : undefined}
                  value={end}
                  onChange={(x) => {
                    setEnd(x.target.value);
                    setError("");
                  }}
                />
              </div>
            </div>

            {duration > 0 && (
              <p className="field-hint">
                {formatDuration(duration)}
                {s !== null && effectiveEnd !== null && effectiveEnd < s
                  ? " · continues past midnight"
                  : ""}
              </p>
            )}

            {isWork && (
              <>
                <div className="toggle-row">
                  <div>
                    <div className="toggle-title">Commute</div>
                    <div className="toggle-sub">
                      Add travel time before and after{" "}
                      {activeDef.name.toLowerCase()}.
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-label="Include commute"
                    aria-checked={hasCommute}
                    className={`glass-switch ${hasCommute ? "on" : ""}`}
                    onClick={() => setHasCommute((v) => !v)}
                  >
                    <span className="glass-switch-thumb" />
                  </button>
                </div>

                {hasCommute && (
                  <div className="field">
                    <span className="field-label">Each way</span>
                    <div className="commute-choices">
                      {[15, 30, 45, 60, 90].map((m) => (
                        <button
                          key={m}
                          type="button"
                          className={`activity-pill ${commuteMinutes === m ? "active" : ""}`}
                          aria-pressed={commuteMinutes === m}
                          onClick={() => setCommuteMinutes(m)}
                        >
                          <span>{m} min</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}

            {!isDuha && (
              <>
                <div className="toggle-row">
                  <div>
                    <div className="toggle-title">Flexible timing</div>
                    <div className="toggle-sub">
                      Allow Asr to shift this session when making room.
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-label="Flexible timing"
                    aria-checked={flexible}
                    className={`glass-switch ${flexible ? "on" : ""}`}
                    onClick={() => {
                      const next = !flexible;
                      setFlexible(next);
                      if (next && s !== null && effectiveEnd !== null) {
                        setEarliest(toClock(mod(s - 60)));
                        setLatest(toClock(mod(effectiveEnd + 60)));
                      }
                    }}
                  >
                    <span className="glass-switch-thumb" />
                  </button>
                </div>

                {flexible && (
                  <div className="two-col">
                    <div className="field">
                      <label htmlFor="c-early">Earliest start</label>
                      <input
                        id="c-early"
                        className="glass-input"
                        type="time"
                        value={earliest}
                        onChange={(x) => setEarliest(x.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="c-late">Latest finish</label>
                      <input
                        id="c-late"
                        className="glass-input"
                        type="time"
                        value={latest}
                        onChange={(x) => setLatest(x.target.value)}
                      />
                    </div>
                  </div>
                )}
              </>
            )}
          </>
        )}

        {error && (
          <p
            ref={(node) => {
              node?.scrollIntoView({ block: "nearest" });
            }}
            className="sheet-error"
            role="alert"
          >
            {error}
          </p>
        )}

        <div className="sheet-footer">
          {initial && onRemove ? (
            <button
              type="button"
              className="quiet-danger"
              data-testid="button-remove"
              onClick={() => setRemoving(true)}
            >
              Remove
            </button>
          ) : (
            <span />
          )}
          <div className="sheet-footer-right">
            <button type="button" className="glass-ghost" onClick={onCancel}>
              Cancel
            </button>
            <button
              disabled={isDuha && !duha}
              data-testid="button-save"
              type="submit"
              className="glass-primary"
            >
              Save
            </button>
          </div>
        </div>
      </form>
      {removing && initial && onRemove && (
        <Confirm
          title={`Remove ${initial.name}?`}
          message={`This removes the ${formatRange(initial.start, initial.end)} entry from your day.`}
          action="Remove"
          onConfirm={() => onRemove(initial.id)}
          onClose={() => setRemoving(false)}
        />
      )}
    </Modal>
  );
}
