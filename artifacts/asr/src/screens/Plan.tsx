import { useMemo, useState } from "react";
import { Ribbon } from "../components/Ribbon";
import { buildTimeline } from "../engine/schedule";
import type { Commitment, Segment } from "../engine/types";
import type { AppState } from "../store";

interface Props {
  state: AppState;
  storageOk: boolean;
  onAddNew: (defaultStart?: number, defaultEnd?: number) => void;
  onEditCommitment: (c: Commitment) => void;
}

export function Plan({ state, storageOk, onAddNew, onEditCommitment }: Props) {
  const { commitments, settings } = state;
  const [selectedGapStart, setSelectedGapStart] = useState<number | null>(null);

  const timeline = useMemo(
    () => buildTimeline(commitments, settings.minWindowMinutes),
    [commitments, settings.minWindowMinutes],
  );

  const handleAddInGap = (seg: Segment) => {
    setSelectedGapStart(null);
    onAddNew(seg.start, seg.end % 1440);
  };

  return (
    <div className="screen plan-layout">
      <div className="plan-header">
        <div>
          <h1 className="editorial-heading">Compose your day.</h1>
          <p className="editorial-sub">A little more space for what matters.</p>
        </div>
        <button type="button" className="glass-primary" onClick={() => onAddNew()}>
          + Add to my day
        </button>
      </div>

      {(timeline.conflicts.length > 0 || !storageOk) && (
        <div className="quiet-alert" role="status">
          {timeline.conflicts.length > 0 && (
            <p>
              Overlap between {timeline.conflicts.map((c) => `${c.a} and ${c.b}`).join("; ")}. Tap either commitment on the ribbon to adjust.
            </p>
          )}
          {!storageOk && <p>Local storage is unavailable. Changes will remain until you close this page.</p>}
        </div>
      )}

      <div className="ribbon-stage">
        <Ribbon
          timeline={timeline}
          commitments={commitments}
          selectedGapStart={selectedGapStart}
          onEditCommitment={onEditCommitment}
          onSelectGap={(seg) => setSelectedGapStart(seg ? seg.start : null)}
          onAddInGap={handleAddInGap}
        />
      </div>
    </div>
  );
}
