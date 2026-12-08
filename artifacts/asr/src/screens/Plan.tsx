import { useMemo, useState } from "react";
import { Radial } from "../components/Radial";
import { TimeSlider } from "../components/TimeSlider";
import { KIND_SWATCH } from "../colors";
import { QUICK_ADD_TEMPLATES, SCHEDULE_PRESETS } from "../engine/presets";
import { CATEGORY_LABEL, buildTimeline } from "../engine/schedule";
import { formatCompact, formatDuration, formatRange, formatTime, mod, spanMinutes } from "../engine/time";
import type { Category, Commitment, Settings } from "../engine/types";
import type { AppState } from "../store";

interface Props {
  state: AppState;
  storageOk: boolean;
  initialSelectId?: string | null;
  prefillFree?: { start: number; duration: number } | null;
  onClearPrefill?: () => void;
  onChange: (commitments: Commitment[]) => void;
  onSettings: (s: Partial<Settings>) => void;
  onReset: () => void;
}

const CATEGORIES: Category[] = ["sleep", "work", "masjid", "other"];
const WINDOW_OPTIONS = [15, 30, 45, 60];

const newId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `c-${Date.now()}-${Math.random().toString(16).slice(2)}`;

function getFlexBuffer(c: Commitment): number {
  if (!c.flexible || c.earliest === undefined || c.latest === undefined) return 60;
  const before = mod(c.start - c.earliest);
  const after = mod(c.latest - c.end);
  const avg = Math.round(((before + after) / 2) / 15) * 15;
  return Math.min(180, Math.max(15, avg || 60));
}

export function Plan({
  state,
  storageOk,
  initialSelectId = null,
  prefillFree = null,
  onClearPrefill,
  onChange,
  onSettings,
  onReset,
}: Props) {
  const { commitments, settings } = state;
  const [selectedId, setSelectedId] = useState<string | null>(() => {
    if (initialSelectId && commitments.some((c) => c.id === initialSelectId)) return initialSelectId;
    return commitments[0]?.id ?? null;
  });
  const [filterCat, setFilterCat] = useState<Category | "all">("all");
  const [selectedFreeSeg, setSelectedFreeSeg] = useState<{ start: number; duration: number } | null>(prefillFree);
  const [confirmReset, setConfirmReset] = useState(false);

  const timeline = useMemo(() => buildTimeline(commitments, settings.minWindowMinutes), [commitments, settings.minWindowMinutes]);
  const conflictNames = useMemo(() => new Set(timeline.conflicts.flatMap((c) => [c.a, c.b])), [timeline.conflicts]);
  const sleepShort = timeline.sleepMinutes < settings.sleepTargetMinutes;

  const selected = useMemo(
    () => commitments.find((c) => c.id === selectedId) ?? commitments[0] ?? null,
    [commitments, selectedId],
  );

  const filtered = useMemo(() => {
    const list = filterCat === "all" ? commitments : commitments.filter((c) => c.category === filterCat);
    return [...list].sort((a, b) => a.start - b.start);
  }, [commitments, filterCat]);

  const updateSelected = (patch: Partial<Commitment>) => {
    if (!selected) return;
    onChange(commitments.map((c) => (c.id === selected.id ? { ...c, ...patch } : c)));
  };

  const handleStartChange = (newStart: number) => {
    if (!selected) return;
    const dur = spanMinutes(selected.start, selected.end) || 60;
    const s = mod(newStart);
    const e = mod(s + dur);
    if (selected.flexible) {
      const buf = getFlexBuffer(selected);
      updateSelected({ start: s, end: e, earliest: mod(s - buf), latest: mod(e + buf) });
    } else {
      updateSelected({ start: s, end: e });
    }
  };

  const handleDurationChange = (newDuration: number) => {
    if (!selected) return;
    const e = mod(selected.start + newDuration);
    if (selected.flexible) {
      const buf = getFlexBuffer(selected);
      updateSelected({ end: e, earliest: mod(selected.start - buf), latest: mod(e + buf) });
    } else {
      updateSelected({ end: e });
    }
  };

  const handleFlexToggle = (flex: boolean) => {
    if (!selected) return;
    if (flex) {
      const buf = 60;
      updateSelected({ flexible: true, earliest: mod(selected.start - buf), latest: mod(selected.end + buf) });
    } else {
      const copy = { ...selected, flexible: false };
      delete copy.earliest;
      delete copy.latest;
      onChange(commitments.map((c) => (c.id === selected.id ? copy : c)));
    }
  };

  const handleBufferChange = (buf: number) => {
    if (!selected) return;
    updateSelected({
      flexible: true,
      earliest: mod(selected.start - buf),
      latest: mod(selected.end + buf),
    });
  };

  const addBlock = (category: Category, customStart?: number, customDuration?: number) => {
    const tpl = QUICK_ADD_TEMPLATES.find((t) => t.category === category) ?? QUICK_ADD_TEMPLATES[3];
    const start = mod(customStart ?? tpl.defaultStart);
    const dur = Math.min(720, Math.max(15, customDuration ?? tpl.defaultDuration));
    const end = mod(start + dur);
    const created: Commitment = {
      id: newId(),
      name: tpl.name,
      category,
      start,
      end,
      flexible: tpl.flexible,
      ...(tpl.flexible ? { earliest: mod(start - 60), latest: mod(end + 60) } : {}),
    };
    onChange([...commitments, created]);
    setSelectedId(created.id);
    setFilterCat("all");
    setSelectedFreeSeg(null);
    onClearPrefill?.();
  };

  const removeBlock = (id: string) => {
    const next = commitments.filter((x) => x.id !== id);
    onChange(next);
    if (selectedId === id) setSelectedId(next[0]?.id ?? null);
  };

  const applyPreset = (presetId: string) => {
    const preset = SCHEDULE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const fresh = preset.commitments.map((c) => ({ ...c, id: newId() }));
    onChange(fresh);
    setSelectedId(fresh[0]?.id ?? null);
    setFilterCat("all");
    setSelectedFreeSeg(null);
  };

  const handleRingSelect = (idx: number | null) => {
    if (idx === null) {
      setSelectedFreeSeg(null);
      return;
    }
    const seg = timeline.segments[idx];
    if (!seg) return;
    if (seg.kind === "free") {
      setSelectedFreeSeg({
        start: seg.start,
        duration: Math.min(120, Math.max(15, Math.floor(seg.duration / 15) * 15)),
      });
    } else {
      setSelectedFreeSeg(null);
      const match = commitments.find((c) => seg.names.includes(c.name));
      if (match) setSelectedId(match.id);
    }
  };

  const selectedDuration = selected ? spanMinutes(selected.start, selected.end) : 60;
  const flexBuffer = selected ? getFlexBuffer(selected) : 60;

  return (
    <div className="screen plan-stage">
      {/* Compact top toolbar: Presets + Sleep Target + Min Window */}
      <div className="plan-toolbar glass-card">
        <div className="toolbar-group">
          <span className="eyebrow">Quick start</span>
          <div className="pill-row">
            {SCHEDULE_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                className="mini-pill"
                title={p.summary}
                onClick={() => applyPreset(p.id)}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="toolbar-divider" aria-hidden="true" />

        <div className="toolbar-group toolbar-slider">
          <TimeSlider
            compact
            label="Sleep target"
            valueLabel={formatCompact(settings.sleepTargetMinutes)}
            min={300}
            max={600}
            step={15}
            nudgeStep={0}
            value={settings.sleepTargetMinutes}
            onChange={(m) => onSettings({ sleepTargetMinutes: m })}
            accent={KIND_SWATCH.sleep}
          />
        </div>

        <div className="toolbar-divider" aria-hidden="true" />

        <div className="toolbar-group">
          <span className="eyebrow">Min window</span>
          <div className="pill-row">
            {WINDOW_OPTIONS.map((m) => (
              <button
                key={m}
                type="button"
                className={`mini-pill ${settings.minWindowMinutes === m ? "active" : ""}`}
                aria-pressed={settings.minWindowMinutes === m}
                onClick={() => onSettings({ minWindowMinutes: m })}
              >
                {m}m
              </button>
            ))}
          </div>
        </div>

        <div className="toolbar-reset">
          {!confirmReset ? (
            <button type="button" className="link-muted" onClick={() => setConfirmReset(true)}>Reset</button>
          ) : (
            <span className="confirm-inline" role="alertdialog" aria-label="Confirm reset">
              <button type="button" className="link-sm" onClick={() => { onReset(); setConfirmReset(false); }}>Erase</button>
              <button type="button" className="link-muted" onClick={() => setConfirmReset(false)}>Cancel</button>
            </span>
          )}
        </div>
      </div>

      {/* Main split workspace: Left live ring, Right list + live slider editor */}
      <div className="stage-split plan-body">
        <div className="stage-visual plan-visual">
          <Radial
            timeline={timeline}
            selected={null}
            highlightName={selected?.name ?? null}
            onSelect={handleRingSelect}
            size="compact"
          >
            <div className="hero-number compact-hero">{formatCompact(timeline.meaningfulMinutes)}</div>
            <div className="hero-caption">Personal time</div>
            <div className={`hero-sub ${sleepShort ? "warn-text" : ""}`}>
              Sleep {formatCompact(timeline.sleepMinutes)} / {formatCompact(settings.sleepTargetMinutes)}
            </div>
          </Radial>

          {selectedFreeSeg ? (
            <div className="gap-banner">
              <span>Free window {formatRange(selectedFreeSeg.start, mod(selectedFreeSeg.start + selectedFreeSeg.duration))}</span>
              <button
                type="button"
                className="mini-pill active"
                onClick={() => addBlock("other", selectedFreeSeg.start, selectedFreeSeg.duration)}
              >
                + Fill this gap
              </button>
            </div>
          ) : (
            <p className="hint-compact">Click any ring segment to edit or fill a gap.</p>
          )}

          <div className="quick-add-row" aria-label="Quick add commitment">
            {QUICK_ADD_TEMPLATES.map((t) => (
              <button
                key={t.category}
                type="button"
                className="quick-add-btn"
                onClick={() => addBlock(t.category)}
              >
                <i className="swatch" style={{ background: KIND_SWATCH[t.category] }} />
                <span>+ {t.label}</span>
              </button>
            ))}
          </div>

          {(!storageOk || timeline.conflicts.length > 0 || sleepShort) && (
            <div className="plan-alerts" role="status">
              {timeline.conflicts.length > 0 && (
                <span>Overlap: {timeline.conflicts.map((c) => `${c.a} & ${c.b}`).join("; ")}</span>
              )}
              {sleepShort && <span>Sleep is under your {formatCompact(settings.sleepTargetMinutes)} target.</span>}
              {!storageOk && <span>Storage blocked — changes stay for this session only.</span>}
            </div>
          )}
        </div>

        <div className="stage-panel plan-editor-col">
          {/* Top: Compact filterable block list */}
          <div className="glass-card blocks-card">
            <div className="blocks-head">
              <div className="pill-row">
                <button
                  type="button"
                  className={`mini-pill ${filterCat === "all" ? "active" : ""}`}
                  onClick={() => setFilterCat("all")}
                >
                  All ({commitments.length})
                </button>
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`mini-pill ${filterCat === cat ? "active" : ""}`}
                    onClick={() => setFilterCat(cat)}
                  >
                    <i className="swatch" style={{ background: KIND_SWATCH[cat] }} />
                    {cat === "work" ? "Work" : cat === "other" ? "Other" : CATEGORY_LABEL[cat]}
                  </button>
                ))}
              </div>
            </div>

            <div className="blocks-list" role="listbox" aria-label="Scheduled commitments">
              {filtered.length === 0 ? (
                <p className="empty-inline">No blocks here yet. Tap a + button to add one.</p>
              ) : (
                filtered.map((c) => {
                  const isSel = selected?.id === c.id;
                  const hasConflict = conflictNames.has(c.name);
                  return (
                    <div
                      key={c.id}
                      role="option"
                      aria-selected={isSel}
                      tabIndex={0}
                      className={`block-row ${isSel ? "selected" : ""} ${hasConflict ? "conflict" : ""}`}
                      onClick={() => {
                        setSelectedId(c.id);
                        setSelectedFreeSeg(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedId(c.id);
                        }
                      }}
                    >
                      <i className="swatch" style={{ background: KIND_SWATCH[c.category] }} />
                      <span className="block-name">{c.name}</span>
                      <span className="block-time">{formatRange(c.start, c.end)}</span>
                      {c.flexible && <span className="flex-tag">Flex</span>}
                      {hasConflict && <span className="conflict-tag">Overlap</span>}
                      <button
                        type="button"
                        className="block-del"
                        aria-label={`Remove ${c.name}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          removeBlock(c.id);
                        }}
                      >
                        ×
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Bottom: Direct-manipulation slider inspector */}
          <div className="glass-card inspector-editor">
            {selected ? (
              <>
                <div className="editor-top">
                  <input
                    className="name-input"
                    value={selected.name}
                    maxLength={80}
                    aria-label="Commitment name"
                    placeholder="Block name"
                    onChange={(e) => updateSelected({ name: e.target.value })}
                  />
                  <span className="editor-range-pill">
                    {formatRange(selected.start, selected.end)}
                  </span>
                </div>

                <div className="editor-pills-row">
                  <div className="pill-row" role="radiogroup" aria-label="Category">
                    {CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        className={`mini-pill ${selected.category === cat ? "active" : ""}`}
                        aria-pressed={selected.category === cat}
                        onClick={() => updateSelected({ category: cat })}
                      >
                        <i className="swatch" style={{ background: KIND_SWATCH[cat] }} />
                        {cat === "work" ? "Work" : cat === "other" ? "Other" : CATEGORY_LABEL[cat]}
                      </button>
                    ))}
                  </div>

                  <div className="seg-switch" role="radiogroup" aria-label="Timing flexibility">
                    <button
                      type="button"
                      className={!selected.flexible ? "active" : ""}
                      onClick={() => handleFlexToggle(false)}
                    >
                      Fixed
                    </button>
                    <button
                      type="button"
                      className={selected.flexible ? "active" : ""}
                      onClick={() => handleFlexToggle(true)}
                    >
                      Flexible
                    </button>
                  </div>
                </div>

                <div className="sliders-grid">
                  <TimeSlider
                    label="Start time"
                    valueLabel={formatTime(selected.start)}
                    min={0}
                    max={1425}
                    step={15}
                    value={selected.start}
                    onChange={handleStartChange}
                    accent={KIND_SWATCH[selected.category]}
                  />
                  <TimeSlider
                    label="Duration"
                    valueLabel={formatDuration(selectedDuration)}
                    min={15}
                    max={720}
                    step={15}
                    value={selectedDuration}
                    onChange={handleDurationChange}
                    accent={KIND_SWATCH[selected.category]}
                  />
                </div>

                {selected.flexible && (
                  <div className="flex-slider-wrap">
                    <TimeSlider
                      compact
                      label="Allowed shift window"
                      valueLabel={`±${formatCompact(flexBuffer)} (${formatRange(selected.earliest ?? selected.start, selected.latest ?? selected.end)})`}
                      min={15}
                      max={180}
                      step={15}
                      value={flexBuffer}
                      onChange={handleBufferChange}
                      accent="var(--champagne)"
                    />
                  </div>
                )}
              </>
            ) : (
              <p className="empty-inline">Select a block above or add a new one to adjust its timing with sliders.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
