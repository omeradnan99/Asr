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
  const activeTab = view === "refine" ? "today" : view === "privacy" ? "plan" : view;

  return (
    <>
      <div className="atmosphere" aria-hidden="true"><div className="floor-light" /></div>
      <main className="app" id="main">
        {view === "today" && <Today state={state} goPlan={() => setView("plan")} goRefine={() => setView("refine")} />}
        {view === "refine" && (
          <Refine
            state={state}
            onClose={() => setView("today")}
            onAccept={(proposed: Commitment[]) => { update({ commitments: proposed }); setView("today"); }}
          />
        )}
        {view === "plan" && (
          <Plan
            state={state}
            storageOk={storageOk}
            onChange={(commitments) => update({ commitments })}
            onSettings={(s: Partial<Settings>) => setState((st) => ({ ...st, settings: { ...st.settings, ...s }, isExample: false }))}
            onReset={() => setState(resetState(storage))}
            openPrivacy={() => setView("privacy")}
          />
        )}
        {view === "privacy" && <Privacy onClose={() => setView("plan")} />}
        {view === "perspective" && (
          <Perspective state={state} setDays={(d) => setState((s) => ({ ...s, settings: { ...s.settings, ramadanDays: d } }))} />
        )}
      </main>
      <nav className="nav" aria-label="Primary">
        <div className="nav-inner">
          {TABS.map((t) => (
            <button key={t.id} aria-current={activeTab === t.id ? "page" : undefined} onClick={() => setView(t.id)}>
              {t.label}
            </button>
          ))}
        </div>
      </nav>
    </>
  );
}
