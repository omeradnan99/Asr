import { useMemo, useState } from "react";
import { Ribbon } from "../components/Ribbon";
import { buildTimeline } from "../engine/schedule";
import type { Commitment, Segment } from "../engine/types";
import type { SkyAnchors } from "../sky";
import type { AppState } from "../store";

interface Props {
  week: React.ReactNode;
  state: AppState;
  anchors: SkyAnchors;
  onSetup: () => void;
  onAddNew: (
    defaultStart?: number,
    defaultEnd?: number,
    mode?: "schedule" | "window",
  ) => void;
  onEditCommitment: (c: Commitment) => void;
}

export function Plan({
  week,
  state,
  anchors,
  onAddNew,
  onEditCommitment,
  onSetup,
}: Props) {
  const { commitments, settings } = state;
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const timeline = useMemo(
    () => buildTimeline(commitments, settings.minWindowMinutes),
    [commitments, settings.minWindowMinutes],
  );

  const handleAddInGap = (seg: Segment) => {
    onAddNew(seg.start, seg.duration === 1440 ? 30 : seg.end % 1440, "window");
  };

  return (
    <div className="screen plan-layout plan-fade-in">
      <div className="plan-header">
        <div>
          <h1 className="editorial-heading">Your plan</h1>
          <span className="plan-meta">
            {settings.location
              ? `${settings.location.label} · ${settings.juristicSchool === "hanafi" ? "Hanafi" : "Standard"}`
              : ""}
          </span>
        </div>
        <div className="plan-header-actions">
          <button type="button" className="glass-ghost-sm" onClick={onSetup}>
            Setup
          </button>
          <button
            type="button"
            className="glass-btn-sm plan-add-btn"
            aria-label="Add to my day"
            onClick={() => onAddNew(undefined, undefined, "schedule")}
          >
            +
          </button>
        </div>
      </div>

      {week}
      {timeline.conflicts.length > 0 && (
        <div className="quiet-alert" role="status">
          <p>
            Overlap:{" "}
            {timeline.conflicts.map((c) => `${c.a} & ${c.b}`).join("; ")}. Tap a
            row to adjust.
          </p>
        </div>
      )}

      <div className="ribbon-stage">
        <Ribbon
          timeline={timeline}
          commitments={commitments}
          anchors={anchors}
          expandedKey={expandedKey}
          onToggleExpand={setExpandedKey}
          onEditCommitment={onEditCommitment}
          onAddInGap={handleAddInGap}
        />
      </div>
    </div>
  );
}
