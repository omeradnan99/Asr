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
  const [selectedGapStart, setSelectedGapStart] = useState<number | null>(null);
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
    setSelectedGapStart(null);
    onAddNew(seg.start, seg.end % 1440, "window");
  };

  return (
    <div className="screen plan-layout plan-fade-in">
      <div className="plan-header">
        <div>
          <h1 className="editorial-heading">Compose your day.</h1>
          <p className="editorial-sub">
            {settings.location
              ? `${settings.location.label} · ${settings.juristicSchool === "hanafi" ? "Hanafi" : "Standard"} prayers`
              : "A little more space for what matters."}
          </p>
        </div>
        <div className="plan-header-actions">
          <button type="button" className="glass-ghost" onClick={() => setShowQuiz(true)}>
            Guided setup
          </button>
          <button type="button" className="glass-primary" onClick={() => onAddNew()}>
            + Add to my day
          </button>
        </div>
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
          anchors={anchors}
          selectedGapStart={selectedGapStart}
          onEditCommitment={onEditCommitment}
          onSelectGap={(seg) => setSelectedGapStart(seg ? seg.start : null)}
          onAddInGap={handleAddInGap}
        />
      </div>
    </div>
  );
}
