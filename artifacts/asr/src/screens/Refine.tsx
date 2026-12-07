import { useMemo } from "react";
import { TimeBar } from "../components/TimeBar";
import { buildTimeline } from "../engine/schedule";
import { refineSchedule } from "../engine/optimizer";
import { formatCompact, formatDuration, formatRange } from "../engine/time";
import type { Commitment } from "../engine/types";
import type { AppState } from "../store";

interface Props {
  state: AppState;
  onAccept: (proposed: Commitment[]) => void;
  onClose: () => void;
}

export function Refine({ state, onAccept, onClose }: Props) {
  const { commitments, settings } = state;
  const result = useMemo(
    () => refineSchedule(commitments, { sleepTargetMinutes: settings.sleepTargetMinutes, minWindowMinutes: settings.minWindowMinutes }),
    [commitments, settings.sleepTargetMinutes, settings.minWindowMinutes],
  );
  const before = useMemo(() => buildTimeline(result.original, settings.minWindowMinutes), [result, settings.minWindowMinutes]);
  const after = useMemo(() => buildTimeline(result.proposed, settings.minWindowMinutes), [result, settings.minWindowMinutes]);
  const improved = result.status === "improved";
  const count = (t: typeof before) => t.windows.filter((w) => w.meaningful).length;

  return (
    <div className="screen">
      <button className="back" onClick={onClose}>← Today</button>
      <h1 className="title">Refine my day</h1>
      <p className="lede" role="status">{result.message}</p>

      <div className="bars">
        <div>
          <div className="bar-label">Your routine</div>
          <TimeBar timeline={before} label={`Your routine. ${formatCompact(before.meaningfulMinutes)} available.`} />
        </div>
        {improved && (
          <div>
            <div className="bar-label">Refined</div>
            <TimeBar timeline={after} label={`Refined routine. ${formatCompact(after.meaningfulMinutes)} available.`} />
          </div>
        )}
      </div>

      <dl className="compare" style={{ margin: "30px 0 0" }}>
        {[
          ["Total available", before.meaningfulMinutes, after.meaningfulMinutes],
          ["Longest uninterrupted window", before.longestMinutes, after.longestMinutes],
          ["Planned sleep", before.sleepMinutes, after.sleepMinutes],
        ].map(([k, a, b]) => (
          <div className="line" key={k as string}>
            <dt className="k">{k as string}</dt>
            <dd className="v" style={{ margin: 0 }}>
              {improved && a !== b ? (
                <>
                  {formatCompact(a as number)}
                  <span className="arrow" aria-label="becomes">→</span>
                  {formatCompact(b as number)}
                </>
              ) : (
                formatCompact(a as number)
              )}
            </dd>
          </div>
        ))}
      </dl>

      {improved && count(before) !== count(after) && (
        <p className="small" style={{ marginTop: 18 }}>
          {count(before)} windows become {count(after)}, so personal time is less broken up.
        </p>
      )}

      {improved && (
        <div className="changes">
          <h2 className="eyebrow">Proposed changes</h2>
          <ul>
            {result.changes.map((c) => (
              <li key={c.id}>
                <b style={{ fontWeight: 500 }}>{c.name}</b> moves {formatDuration(Math.abs(c.shiftMinutes))} {c.shiftMinutes > 0 ? "later" : "earlier"}: {formatRange(c.fromStart, c.fromEnd)} to {formatRange(c.toStart, c.toEnd)}.
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="btns">
        {improved ? (
          <>
            <button className="primary" onClick={() => onAccept(result.proposed)}>Accept this routine</button>
            <button className="ghost" onClick={onClose}>Keep mine</button>
          </>
        ) : (
          <button className="ghost" onClick={onClose}>Back to Today</button>
        )}
      </div>
    </div>
  );
}
