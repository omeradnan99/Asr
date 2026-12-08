import { useCallback, useEffect, useState } from "react";
import { Today } from "./screens/Today";
import { Plan } from "./screens/Plan";
import { Perspective } from "./screens/Perspective";
import { Refine } from "./screens/Refine";
import { Privacy } from "./screens/Privacy";
import { getBrowserStorage, loadState, resetState, saveState, type AppState } from "./store";
import type { Commitment, Settings } from "./engine/types";

type View = "today" | "plan" | "perspective" | "refine" | "privacy";
const TABS: { id: "today" | "plan" | "perspective"; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "plan", label: "Plan" },
  { id: "perspective", label: "Perspective" },
];

function viewFromHash(): View {
  const h = window.location.hash.replace("#", "");
  return (["today", "plan", "perspective", "refine", "privacy"] as View[]).includes(h as View) ? (h as View) : "today";
}

export default function App() {
  const storage = getBrowserStorage();
  const [state, setState] = useState<AppState>(() => loadState(storage));
  const [storageOk, setStorageOk] = useState(true);
  const [view, setViewState] = useState<View>(viewFromHash);
  const [planSelectId, setPlanSelectId] = useState<string | null>(null);
  const [planPrefillFree, setPlanPrefillFree] = useState<{ start: number; duration: number } | null>(null);

  const setView = useCallback((v: View) => {
    setViewState(v);
    history.replaceState(null, "", `#${v}`);
    window.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    const onHash = () => setViewState(viewFromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    setStorageOk(saveState(storage, state));
  }, [state]);

  const update = (patch: Partial<AppState>) => setState((s) => ({ ...s, ...patch, isExample: false }));
  const updateSettings = (s: Partial<Settings>) =>
    setState((st) => ({ ...st, settings: { ...st.settings, ...s }, isExample: false }));

  const updateOneCommitment = (updated: Commitment) => {
    setState((st) => ({
      ...st,
      commitments: st.commitments.map((c) => (c.id === updated.id ? updated : c)),
      isExample: false,
    }));
  };

  const goPlan = (selectId?: string, prefillFree?: { start: number; duration: number }) => {
    setPlanSelectId(selectId ?? null);
    setPlanPrefillFree(prefillFree ?? null);
    setView("plan");
  };

  const activeTab = view === "refine" ? "today" : view === "privacy" ? "plan" : view;

  return (
    <div className="shell">
      <div className="atmosphere" aria-hidden="true"><div className="floor-light" /></div>

      <header className="topbar">
        <div className="topbar-inner">
          <button className="brand-btn" onClick={() => setView("today")}>
            <span className="brand-mark">Asr</span>
            <span className="brand-tag">Make time for what matters.</span>
          </button>

          <nav className="top-nav" aria-label="Primary">
            {TABS.map((t) => (
              <button
                key={t.id}
                aria-current={activeTab === t.id ? "page" : undefined}
                onClick={() => setView(t.id)}
              >
                {t.label}
              </button>
            ))}
          </nav>

          <button
            className={`privacy-btn ${view === "privacy" ? "active" : ""}`}
            onClick={() => setView(view === "privacy" ? "today" : "privacy")}
          >
            Privacy
          </button>
        </div>
      </header>

      <main className="app" id="main">
        {view === "today" && (
          <Today
            state={state}
            goPlan={goPlan}
            goRefine={() => setView("refine")}
            onUpdateCommitment={updateOneCommitment}
          />
        )}
        {view === "refine" && (
          <Refine
            state={state}
            onClose={() => setView("today")}
            onSettings={updateSettings}
            onAccept={(proposed: Commitment[]) => {
              update({ commitments: proposed });
              setView("today");
            }}
          />
        )}
        {view === "plan" && (
          <Plan
            state={state}
            storageOk={storageOk}
            initialSelectId={planSelectId}
            prefillFree={planPrefillFree}
            onClearPrefill={() => setPlanPrefillFree(null)}
            onChange={(commitments) => update({ commitments })}
            onSettings={updateSettings}
            onReset={() => setState(resetState(storage))}
          />
        )}
        {view === "privacy" && <Privacy onClose={() => setView("today")} />}
        {view === "perspective" && (
          <Perspective
            state={state}
            setDays={(d) => setState((s) => ({ ...s, settings: { ...s.settings, ramadanDays: d } }))}
          />
        )}
      </main>

      <nav className="nav mobile-nav" aria-label="Primary mobile">
        <div className="nav-inner">
          {TABS.map((t) => (
            <button key={t.id} aria-current={activeTab === t.id ? "page" : undefined} onClick={() => setView(t.id)}>
              {t.label}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}
