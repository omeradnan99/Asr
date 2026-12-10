import { ControlIcon } from "./ControlIcon";

const ITEMS = [
  { id: "today", label: "Today", icon: "dial" },
  { id: "plan", label: "Plan", icon: "notebook" },
] as const;

type PrimaryView = (typeof ITEMS)[number]["id"];

interface Props {
  current: PrimaryView;
  onNavigate: (view: PrimaryView) => void;
}

export function AppNavigation({ current, onNavigate }: Props) {
  return (
    <nav className="floating-nav" aria-label="Primary">
      <div className="nav-dock">
        {ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            className="nav-item"
            data-testid={`button-nav-${item.id}`}
            aria-current={current === item.id ? "page" : undefined}
            onClick={() => onNavigate(item.id)}
          >
            <span className="nav-glyph">
              <ControlIcon name={item.icon} />
            </span>
            <span className="nav-label">{item.label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}
