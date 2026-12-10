import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AppNavigation } from "./components/AppNavigation";
import { ControlIcon, type ControlIconName } from "./components/ControlIcon";
import { SetupSteps } from "./components/SetupSteps";

test("control icons share one offline SVG treatment and stay out of accessible names", () => {
  const icons: ControlIconName[] = ["dial", "notebook", "sliders", "location", "sunrise", "work", "sunset", "bed"];
  for (const name of icons) {
    const html = renderToStaticMarkup(createElement(ControlIcon, { name }));
    assert.ok(html.includes(`data-icon="${name}"`));
    assert.ok(html.includes('viewBox="0 0 24 24"'));
    assert.ok(html.includes('stroke-width="1.5"'));
    assert.ok(html.includes('aria-hidden="true"'));
    assert.ok(html.includes('focusable="false"'));
    assert.ok(!html.includes("<image"));
  }
});

test("both navigation destinations keep their names and exactly one current state", () => {
  for (const current of ["today", "plan"] as const) {
    const html = renderToStaticMarkup(createElement(AppNavigation, { current, onNavigate: () => {} }));
    const buttons = html.match(/<button\b[\s\S]*?<\/button>/g) ?? [];
    assert.equal(buttons.length, 2);
    assert.equal(buttons.filter((button) => button.includes('aria-current="page"')).length, 1);
    assert.ok(buttons.find((button) => button.includes(`data-testid="button-nav-${current}"`))?.includes('aria-current="page"'));
    assert.ok(html.includes('class="nav-label">Today</span>'));
    assert.ok(html.includes('class="nav-label">Plan</span>'));
    assert.ok(!html.includes("nav-capsule"));
  }
});

test("setup icons expose every step name while showing only the current caption", () => {
  const steps = [
    { id: "location", label: "Location", caption: "Location", icon: "location" },
    { id: "morning", label: "Pre-dawn", caption: "Morning", icon: "sunrise" },
    { id: "midday", label: "Work & Midday", caption: "Work", icon: "work" },
    { id: "evening", label: "Afternoon & Iftar", caption: "Evening", icon: "sunset" },
    { id: "night", label: "Night & Sleep", caption: "Night", icon: "bed" },
  ] as const;
  for (let current = 0; current < steps.length; current++) {
    const html = renderToStaticMarkup(createElement(SetupSteps, { steps, current, onSelect: () => {} }));
    assert.equal((html.match(/<button\b/g) ?? []).length, 5);
    assert.equal((html.match(/aria-label="Step \d:/g) ?? []).length, 5);
    assert.equal((html.match(/aria-current="step"/g) ?? []).length, 1);
    const captions = Array.from(html.matchAll(/class="quiz-step-caption" aria-hidden="true">([^<]*)<\/span>/g));
    assert.deepEqual(captions.map((caption) => caption[1]).filter(Boolean), [steps[current].caption]);
    assert.ok(!html.includes('role="tablist"'));
    assert.ok(!html.includes("quiz-step-dot"));
  }
});
