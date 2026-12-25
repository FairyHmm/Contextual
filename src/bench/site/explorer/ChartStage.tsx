import "./ChartStage.css";
import { useState } from "preact/hooks";

import { formOf } from "../../core/findings/forms.ts";
import {
  type SlotDef,
  type SlotKey,
  markDef,
} from "../../core/findings/marks.ts";
import type { ChartPlan, ChartSpec } from "../../core/findings/spec.ts";
import { fullName } from "../../core/results/labels.ts";
import { EChart } from "../drawing/EChart";
import { split } from "../drawing/split.ts";
import { NToggles } from "./chart-controls";
import { useExplorer } from "./context";
import { Gallery } from "./Gallery";
import { type MenuPos, SlotMenu, SlotRow } from "./slots";

// The chart is the control: its title picks the view/mark, its slot labels
// pick the bound columns. Panels is one slot like any other.

type MenuKey = "all" | SlotKey;

const runSummary = (labels: readonly string[]): string => {
  if (labels.length === 0) return "";
  if (labels.length === 1) return labels[0] ?? "";
  const shown = labels.slice(0, 3).join("; ");
  const more = labels.length > 3 ? ` +${labels.length - 3} more` : "";
  return `${labels.length} runs: ${shown}${more}`;
};

const seriesFilters = (plan: ChartPlan | null, id: string) => {
  if (plan === null) return [];
  const series = plan.series.find(s => s.key === id);
  if (series === undefined) return [];
  const xCol = plan.spec.encode.x ?? "";
  const seen = new Map<
    string,
    NonNullable<(typeof series.marks)[number]["filters"]>[number]
  >();
  for (const m of series.marks) {
    for (const f of m.filters ?? []) {
      if (f.col !== xCol) seen.set(`${f.col}|${f.op}|${f.value}`, f);
    }
  }
  return [...seen.values()];
};

const filtersFor = (plan: ChartPlan | null, id: string) => {
  if (plan === null) return [];
  const mark = plan.series.flatMap(s => s.marks).find(m => m.key === id);
  const direct = mark?.filters;
  if (direct !== undefined && direct.length > 0) return direct;
  return seriesFilters(plan, id);
};

const slotDefOf = (
  menu: MenuKey | null,
  spec: ChartSpec,
): SlotDef | undefined =>
  menu === null || menu === "all"
    ? undefined
    : markDef(spec.mark).slots.find(s => s.key === menu);

const slotKeyOf = (menu: { key: MenuKey } | null): SlotKey | "" => {
  if (menu === null || menu.key === "all") return "";
  return menu.key;
};

const planOf = (result: ChartStageResult): ChartPlan | null =>
  "plan" in result ? result.plan : null;

type ChartStageResult = ReturnType<typeof useExplorer>["data"]["result"];

export function ChartStage() {
  const app = useExplorer();
  const { view, data } = app;
  const [menu, setMenu] = useState<{
    key: MenuKey;
    pos?: MenuPos | undefined;
  } | null>(null);
  const form = formOf(view.form);
  const toggle = (key: MenuKey, pos?: MenuPos): void => {
    setMenu(cur => (cur?.key === key ? null : { key, pos }));
  };
  const panels =
    typeof view.encode.panels === "string" ? view.encode.panels : "";
  const option = split(data.table, panels, t => data.draw(t));
  const names = data.chosen.map(s => fullName(s.label));
  const plan = planOf(data.result);
  const notes = plan === null ? [] : plan.notes;
  const slotDef = slotDefOf(menu === null ? null : menu.key, view);
  const focusMark = (id: string): void => {
    const mark = plan?.series.flatMap(s => s.marks).find(m => m.key === id);
    const series = plan?.series.find(s => s.key === id);
    const focused =
      mark?.focus === true ||
      (mark === undefined &&
        series !== undefined &&
        series.marks.some(m => m.focus));
    const filters = filtersFor(plan, id);
    app.updateView({ focus: focused || filters.length === 0 ? [] : filters });
  };
  const close = (): void => {
    setMenu(null);
  };
  return (
    <div class="stage" data-spec={JSON.stringify(view)} data-mark={view.mark}>
      <button
        type="button"
        class="title"
        onClick={() => {
          toggle("all");
        }}
      >
        {form?.title ?? view.title} <span>▾</span>
      </button>
      <p class="runs" title={names.join("\n")}>
        {runSummary(names)}
      </p>
      <SlotRow menu={slotKeyOf(menu)} toggle={toggle} />
      {notes.length === 0 ? null : <p class="notes">{notes.join(" · ")}</p>}
      {menu === null || menu.key !== "all" ? null : (
        <Gallery
          onForm={f => {
            close();
            app.applyForm(f);
          }}
          onFinding={s => {
            close();
            app.applyView(s.spec, false);
          }}
          onSpec={spec => {
            close();
            app.applyView(spec, false);
          }}
        />
      )}
      <EChart
        onAxis={toggle}
        onMark={focusMark}
        height={Math.max(420, window.innerHeight - 260)}
        option={option}
      />
      <NToggles />
      {slotDef === undefined || menu === null ? null : (
        <SlotMenu def={slotDef} pos={menu.pos} done={close} />
      )}
    </div>
  );
}
