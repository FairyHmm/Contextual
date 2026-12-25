import type { ExploreSession } from "../results/session.ts";
import type { Table } from "../results/table.ts";
import { DEFAULT_SPEC, type ChartSpec, type TableKind } from "./spec.ts";

/** A form: its name, default spec and optional data requirements. */
export interface ChartPreset {
  readonly id: string;
  readonly title: string;
  readonly defaults: Partial<ChartSpec>;
  /** Data conditions under which the form is meaningful. */
  readonly requires?: readonly Requirement[];
}

/** What a preset needs loaded before it produces a chart. */
export type Requirement =
  | "capped"
  | "multi-session"
  | "multi-n"
  | "multi-condition";

/** A form's defaults as a complete spec. */
export function baseSpec(
  form: ChartPreset,
  sessions: readonly string[],
): ChartSpec {
  return {
    ...DEFAULT_SPEC,
    ...form.defaults,
    sessions,
    form: form.id,
    title: form.title,
    focus: [],
  };
}

/** The complete spec for a form. */
export function specForPreset(
  form: ChartPreset,
  sessions: readonly string[],
): ChartSpec {
  return baseSpec(form, sessions);
}

/** Columns a spec reads, for deciding which table it needs. */
export function specColumns(spec: ChartSpec): string[] {
  const out = new Set<string>();
  const add = (v: unknown): void => {
    if (typeof v === "string") {
      if (v !== "") out.add(v);
      return;
    }
    if (!Array.isArray(v)) return;
    for (const x of v) if (typeof x === "string" && x !== "") out.add(x);
  };
  for (const v of Object.values(spec.encode)) add(v);
  add(spec.steps.group);
  add(spec.steps.baseline);
  for (const f of [...(spec.steps.keep ?? []), ...spec.focus]) add(f.col);
  add(spec.steps.summarise?.measure);
  return [...out];
}

/** A frame-only column means frames; a cell-only column means cells. */
export function tableForSpec(
  spec: ChartSpec,
  sessions: readonly ExploreSession[],
): TableKind {
  if (sessions.length === 0) return spec.table;
  let frameOnly = false;
  let cellOnly = false;
  for (const col of specColumns(spec)) {
    for (const s of sessions) {
      const inFrames = s.frames.cols[col] !== undefined;
      const inCells = s.cells.cols[col] !== undefined;
      if (inFrames && !inCells) frameOnly = true;
      if (inCells && !inFrames) cellOnly = true;
    }
  }
  if (frameOnly && !cellOnly) return "frames";
  if (cellOnly && !frameOnly) return "cells";
  return spec.table;
}

export function withTable(
  spec: ChartSpec,
  sessions: readonly ExploreSession[],
): ChartSpec {
  const table = tableForSpec(spec, sessions);
  return table === spec.table ? spec : { ...spec, table };
}

/** Requirements a loaded table/session set either meets or not. */
export function formAvailable(
  form: ChartPreset,
  t: Table,
  sessions: readonly ExploreSession[],
): boolean {
  return (form.requires ?? []).every(req => {
    if (req === "capped")
      return sessions.length > 0 && sessions.every(s => s.capHz > 0);
    if (req === "multi-session")
      return (
        sessions.length > 1 &&
        new Set(t.cols["session"]?.map(String) ?? []).size > 1
      );
    if (req === "multi-condition")
      return new Set(t.cols["condition"]?.map(String) ?? []).size > 1;
    const ns = new Set(t.cols["n"] ?? []);
    return ns.size >= 2;
  });
}
