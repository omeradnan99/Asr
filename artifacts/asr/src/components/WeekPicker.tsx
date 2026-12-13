import { useState } from "react";
import { dateFor, dateLabel, weekDates, type Days } from "../week";
import { Modal, Confirm } from "./Modal";

interface Props {
  today: string;
  selected: string;
  days: Days;
  hasInvites: boolean;
  located: boolean;
  onSelect: (key: string) => void;
  onCopy: (keys: string[], invites: boolean) => void;
}
export function WeekPicker({
  today,
  selected,
  days,
  hasInvites,
  located,
  onSelect,
  onCopy,
}: Props) {
  const dates = weekDates(today);
  const [open, setOpen] = useState(false),
    [confirm, setConfirm] = useState(false),
    [invites, setInvites] = useState(false);
  const [targets, setTargets] = useState<string[]>([]);
  const [notice, setNotice] = useState(""),
    [error, setError] = useState("");
  const options = dates.filter((k) => k !== selected);
  const existing = targets.filter((k) => days[k]);
  const close = () => {
    setOpen(false);
    setConfirm(false);
    setTargets([]);
    setInvites(false);
    setError("");
  };
  const copy = () => {
    try {
      onCopy(targets, invites);
      setNotice(`Copied to ${targets.map(dateLabel).join(", ")}.`);
      close();
    } catch (e) {
      setConfirm(false);
      setError(String(e));
    }
  };
  return (
    <section aria-label="Week">
      <div className="week-strip">
        {dates.map((key) => {
          const d = dateFor(key);
          return (
            <button
              key={key}
              aria-label={dateLabel(key)}
              aria-pressed={key === selected}
              aria-current={key === today ? "date" : undefined}
              onClick={() => {
                onSelect(key);
                setNotice("");
              }}
            >
              {d.toLocaleDateString("en-US", { weekday: "short" })}
              <strong>{d.getDate()}</strong>
            </button>
          );
        })}
      </div>
      <div className="week-actions">
        <span>
          {selected === today ? "Today · " : ""}
          {dateLabel(selected)}
        </span>
        <button
          onClick={() => {
            setOpen(true);
            setNotice("");
          }}
        >
          Copy day
        </button>
      </div>
      {notice && (
        <p className="quiet-note" role="status">
          {notice}
        </p>
      )}
      {open && (
        <Modal titleId="copy-title" onClose={close}>
          <div className="sheet-header">
            <h2 className="sheet-title" id="copy-title">
              Copy {dateLabel(selected)}
            </h2>
            <button className="sheet-close" aria-label="Close" onClick={close}>
              ×
            </button>
          </div>
          <p className="field-hint">
            {located
              ? "Prayer times adjust to each date."
              : "Set a city in Preferences for local prayer times. Otherwise times stay the same."}
          </p>
          <button
            className="inline-action"
            onClick={() => setTargets(targets.length === 6 ? [] : options)}
          >
            {targets.length === 6 ? "Clear selection" : "Select all other days"}
          </button>
          {options.map((k) => (
            <label key={k} className="copy-option">
              <input
                type="checkbox"
                checked={targets.includes(k)}
                onChange={(e) =>
                  setTargets(
                    e.target.checked
                      ? [...targets, k]
                      : targets.filter((t) => t !== k),
                  )
                }
              />
              {dateLabel(k)}
              {days[k] && <small>Has a plan</small>}
            </label>
          ))}
          {hasInvites && (
            <label className="copy-option">
              <input
                type="checkbox"
                checked={invites}
                onChange={(e) => setInvites(e.target.checked)}
              />
              Include get-togethers
            </label>
          )}
          {error && <p role="alert">{error}</p>}
          <div className="sheet-footer">
            <button className="glass-ghost" onClick={close}>
              Cancel
            </button>
            <button
              className="glass-primary"
              disabled={!targets.length}
              onClick={() => (existing.length ? setConfirm(true) : copy())}
            >
              Copy
              {targets.length
                ? ` to ${targets.length} day${targets.length === 1 ? "" : "s"}`
                : ""}
            </button>
          </div>
          {confirm && (
            <Confirm
              title="Replace existing plans?"
              message={`This will replace all activities on ${existing.map(dateLabel).join(", ")}, including any invitations and custom activities.`}
              action="Replace and copy"
              onClose={() => setConfirm(false)}
              onConfirm={copy}
            />
          )}
        </Modal>
      )}
    </section>
  );
}
