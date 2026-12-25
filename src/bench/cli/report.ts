import type { Drop, Entry } from "../core/methods/entries.ts";
import { shortLabel } from "../core/results/labels.ts";
import { median } from "../core/stats/math.ts";
import type { Sample } from "./sample.ts";

/** What the two subcommands measure. */
export interface Mode {
  /** Capped vsync pacing (time mode) or uncapped (frames mode). */
  capped: boolean;
  /** Fixed wall-clock window (time) or fixed frame count (frames). */
  timeBased: boolean;
  /** Refresh cap in Hz (time mode). */
  hz: number;
  /** Measured window in seconds (time mode). */
  seconds: number;
  /** Warm-up in seconds (time mode). */
  warmupSeconds: number;
  /** Measured frames (frames mode). */
  frames: number;
  /** Warm-up frames (frames mode). */
  warmup: number;
}

export interface Column {
  /** Raw result field, or "name"/"range". */
  readonly key: string;
  readonly name: string;
  /** Which end of the column is the best result. */
  readonly better: "max" | "min" | null;
}

type Cell = (samples: readonly Sample[], repeats: number) => string;

interface ColumnDef {
  readonly key: string;
  readonly better: "max" | "min" | null;
  readonly cell?: Cell;
}

const med =
  (field: (s: Sample) => number, digits: number): Cell =>
  samples =>
    median(samples.map(field)).toFixed(digits);

const spread =
  (field: (s: Sample) => number, digits: number): Cell =>
  samples => {
    const all = samples.map(field);
    return `${Math.min(...all).toFixed(digits)}-${Math.max(...all).toFixed(digits)}`;
  };

const columnDefs = (mode: Mode, repeats: number): ColumnDef[] =>
  mode.capped
    ? [
        { key: "name", better: null },
        ...(repeats > 1
          ? [{ key: "range", better: null, cell: spread(s => s.delivered, 0) }]
          : []),
        { key: "delivered", better: "max", cell: med(s => s.delivered, 0) },
        { key: "dropped", better: "min", cell: med(s => s.dropped, 0) },
        { key: "frame-max", better: "min", cell: med(s => s.frameMax, 1) },
        { key: "frame-p95", better: "min", cell: med(s => s.frameP95, 1) },
        { key: "frame-p99", better: "min", cell: med(s => s.frameP99, 1) },
        { key: "js", better: "min", cell: med(s => s.js, 2) },
      ]
    : [
        { key: "name", better: null },
        { key: "frame", better: "min", cell: med(s => s.frame, 1) },
        ...(repeats > 1
          ? [{ key: "range", better: null, cell: spread(s => s.frame, 1) }]
          : []),
        { key: "frame-p95", better: "min", cell: med(s => s.frameP95, 1) },
        { key: "frame-p99", better: "min", cell: med(s => s.frameP99, 1) },
        { key: "js", better: "min", cell: med(s => s.js, 2) },
        { key: "browser", better: "min", cell: med(s => s.browser, 1) },
        { key: "delivered", better: "max", cell: med(s => s.delivered, 0) },
        { key: "low1", better: "max", cell: med(s => s.low1, 0) },
      ];

const columnName = (key: string): string =>
  key === "range" ? "Range" : shortLabel(key);

export const header = (mode: Mode, repeats: number): Column[] =>
  columnDefs(mode, repeats).map(({ key, better }) => ({
    key,
    name: columnName(key),
    better,
  }));

/** One table row: medians over the repeats, plus the spread across repeats. */
export function summarize(
  name: string,
  samples: Sample[],
  mode: Mode,
  repeats: number,
): string[] {
  return columnDefs(mode, repeats).map(({ key, cell }) =>
    key === "name" ? name : (cell?.(samples, repeats) ?? ""),
  );
}

/** The "skipping…" notes for methods a sweep dropped, one per gated param. */
export function skipNotes(dropped: readonly Drop[]): string[] {
  return dropped.map(
    ({ param, value, names }) =>
      `! ${param}=${value}: skipping ${names.length} method(s) that do not ` +
      `support it: ${names.join(", ")}.`,
  );
}

/**
 * The warning for a bare method name that spans variants, or null when none do.
 * `entries` is what is actually being run (or checked); `verb` sets the note.
 */
export function sharedNote(
  shared: readonly string[],
  entries: readonly Entry[],
  verb = "running",
): string | null {
  if (shared.length === 0) return null;
  const names = shared
    .map(name =>
      entries
        .filter(e => e.method === name)
        .map(e => e.name)
        .join(" + "),
    )
    .join(", ");
  return (
    `! ${shared.join(", ")} exists in more than one variant: ` +
    `${verb} ${names}. Use --method html/translate to pick one.`
  );
}
