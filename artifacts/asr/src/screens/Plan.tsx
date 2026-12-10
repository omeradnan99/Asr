import { useMemo, useState } from "react";
import { Ribbon } from "../components/Ribbon";
import { ScheduleQuiz } from "../components/ScheduleQuiz";
import type { QuizAnswers } from "../engine/quiz";
import { buildTimeline } from "../engine/schedule";
import type { Commitment, Segment, Settings } from "../engine/types";
import type { SkyAnchors } from "../sky";
import type { AppState } from "../store";

interface Props {
  state: AppState;
  anchors: SkyAnchors;
  storageOk: boolean;
  onAddNew: (defaultStart?: number, defaultEnd?: number, mode?: "schedule" | "window") => void;
  onEditCommitment: (c: Commitment) => void;
  onCompleteQuiz: (
    commitments: Commitment[],
    settingsPatch: Partial<Settings>,
    quizAnswers: QuizAnswers,
  ) => void;
}

export function Plan({ state, anchors, storageOk, onAddNew, onEditCommitment, onCompleteQuiz }: Props) {
  const { commitments, settings, isExample } = state;
  const [expandedStart, setExpandedStart] = useState<number | null>(null);
  const [showQuiz, setShowQuiz] = useState<boolean>(isExample);

  const timeline = useMemo(
    () => buildTimeline(commitments, settings.minWindowMinutes),
    [commitments, settings.minWindowMinutes],
  );

  if (showQuiz) {
    return (
      <ScheduleQuiz
        settings={settings}
        initialAnswers={state.quizAnswers}
        onComplete={(nextCommitments, patch, answers) => {
          onCompleteQuiz(nextCommitments, patch, answers);
          setShowQuiz(false);
        }}
        onSkip={() => setShowQuiz(false)}
      />
    );
  }

  const handleAddInGap = (seg: Segment) => {
    setExpandedStart(null);
    onAddNew(seg.start, seg.end % 1440, "window");
  };

  return (
    <div className="screen plan-layout plan-fade-in">
      <div className="plan-header">
        <span className="plan-meta">
          {settings.location
            ? `${settings.location.label} · ${settings.juristicSchool === "hanafi" ? "Hanafi" : "Standard"}`
            : ""}
        </span>
        <div className="plan-header-actions">
          <button type="button" className="glass-ghost-sm" onClick={() => setShowQuiz(true)}>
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

      {(timeline.conflicts.length > 0 || !storageOk) && (
        <div className="quiet-alert" role="status">
          {timeline.conflicts.length > 0 && (
            <p>
              Overlap: {timeline.conflicts.map((c) => `${c.a} & ${c.b}`).join("; ")}. Tap a row to adjust.
            </p>
          )}
          {!storageOk && <p>Storage unavailable — changes will not be saved after closing.</p>}
        </div>
      )}

      <div className="ribbon-stage">
        <Ribbon
          timeline={timeline}
          commitments={commitments}
          anchors={anchors}
          expandedStart={expandedStart}
          onToggleExpand={(seg) => setExpandedStart(seg ? seg.start : null)}
          onEditCommitment={onEditCommitment}
          onAddInGap={handleAddInGap}
        />
      </div>
    </div>
  );
}
