import { useMemo, useRef } from "preact/hooks";

import { applyColumns } from "../../core/findings/columns.ts";
import type { CustomDefs } from "../../core/findings/definitions.ts";
import { withTable } from "../../core/findings/preset.ts";
import type { ChartSpec } from "../../core/findings/spec.ts";
import type { ExploreSession } from "../../core/results/session.ts";
import { type Table } from "../../core/results/table.ts";
import { type PlanResult, planAny } from "../charts/planner.ts";
import { joinSessions, perRun } from "../charts/series.ts";
import { planOption } from "../drawing/draw.ts";
import type { ChartOption } from "../drawing/option.ts";

// Everything the explorer derives from its state: sessions with custom
// columns, the stacked table for the current spec, and the plan and chart
// option (or the error a custom plot threw).

export interface ExploreData {
  draw: (part: Table, patch?: Partial<ChartSpec>) => ChartOption | null;
  readonly withCols: readonly ExploreSession[];
  readonly chosen: readonly ExploreSession[];
  readonly table: Table;
  readonly result: PlanResult;
}

export function useExploreData(
  sessions: readonly ExploreSession[],
  selected: readonly string[],
  spec: ChartSpec,
  defs: CustomDefs,
  plotId: string,
): ExploreData {
  const withCols = useMemo(
    () => sessions.map(s => applyColumns(s, defs.columns)),
    [sessions, defs.columns],
  );
  const chosen = useMemo(
    () => withCols.filter(s => selected.includes(s.id)),
    [withCols, selected],
  );
  const fullSpec = useMemo(() => withTable(spec, chosen), [spec, chosen]);
  const cache = useRef<{
    chosen: readonly ExploreSession[];
    tables: Map<"cells" | "frames", Table>;
  }>({ chosen: [], tables: new Map() });
  const table = useMemo(() => {
    if (cache.current.chosen !== chosen)
      cache.current = { chosen, tables: new Map() };
    const hit = cache.current.tables.get(fullSpec.table);
    if (hit !== undefined) return hit;
    const made = joinSessions(chosen, fullSpec.table);
    cache.current.tables.set(fullSpec.table, made);
    return made;
  }, [chosen, fullSpec.table]);
  const result = useMemo(
    () => planAny(perRun(fullSpec), table, defs, plotId),
    [fullSpec, table, defs, plotId],
  );
  const draw: ExploreData["draw"] = (part, patch = {}) =>
    planOption(perRun({ ...fullSpec, ...patch }), part, defs, plotId);
  return { withCols, chosen, table, result, draw };
}
