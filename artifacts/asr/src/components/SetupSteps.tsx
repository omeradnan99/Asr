import { ControlIcon, type ControlIconName } from "./ControlIcon";

interface Step {
  id: string;
  label: string;
  caption: string;
  icon: ControlIconName;
}

interface Props {
  steps: readonly Step[];
  current: number;
  onSelect: (index: number) => void;
}

export function SetupSteps({ steps, current, onSelect }: Props) {
  return (
    <nav className="quiz-steps" aria-label="Setup steps">
      {steps.map((step, index) => (
        <button
          key={step.id}
          type="button"
          className={`quiz-step ${index === current ? "is-current" : index < current ? "is-previous" : ""}`}
          data-testid={`button-setup-${step.id}`}
          onClick={() => onSelect(index)}
          aria-label={`Step ${index + 1}: ${step.label}`}
          aria-current={index === current ? "step" : undefined}
          title={step.label}
        >
          <span className="quiz-step-glyph">
            <ControlIcon name={step.icon} />
          </span>
          <span className="quiz-step-caption" aria-hidden="true">
            {index === current ? step.caption : null}
          </span>
        </button>
      ))}
    </nav>
  );
}
