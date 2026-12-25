import {
  MARK_KINDS,
  type ChartSpec,
  type Encoding,
  type LayoutKind,
  type MarkKind,
} from "./spec.ts";

// What each mark draws: the slots it reads, the column roles it accepts and
// the data shape it takes. The planner and the explorer both read this table,
// so a mark never needs a hand-written menu or drawing-specific mode.

export const DATA_SHAPES = [
  "observations",
  "groups",
  "distribution",
  "histogram",
  "grid",
  "flows",
] as const;
export type DataShape = (typeof DATA_SHAPES)[number];

export type ColumnRole = "measure" | "category" | "any";
export type SlotKey = keyof Encoding;

export interface SlotDef {
  readonly key: SlotKey;
  readonly label: string;
  readonly roles: readonly ColumnRole[];
  readonly required?: boolean;
  readonly multi?: boolean;
}

export interface MarkDef {
  readonly kind: MarkKind;
  readonly title: string;
  readonly layout: LayoutKind;
  readonly shapes: readonly DataShape[];
  readonly slots: readonly SlotDef[];
  /** Presentation guide fixed by the mark, not chosen per card. */
  readonly reference?: "diagonal";
}

const slot = (
  key: SlotKey,
  label: string,
  roles: readonly ColumnRole[],
  extra: Partial<Pick<SlotDef, "required" | "multi">> = {},
): SlotDef => ({ key, label, roles, ...extra });

const ANY: readonly ColumnRole[] = ["any"];
const MEASURE: readonly ColumnRole[] = ["measure"];
const CATEGORY: readonly ColumnRole[] = ["category"];

const CARTESIAN = [
  slot("x", "across", ANY, { required: true }),
  slot("y", "up", ANY, { required: true, multi: true }),
  slot("color", "colour", ANY),
  slot("panels", "panels", ANY),
] as const;

const SHAPES: Record<MarkKind, Omit<MarkDef, "kind" | "title">> = {
  line: {
    layout: "cartesian",
    shapes: ["observations", "groups"],
    slots: CARTESIAN,
  },
  area: {
    layout: "cartesian",
    shapes: ["observations", "groups"],
    slots: CARTESIAN,
  },
  bar: { layout: "cartesian", shapes: ["groups"], slots: CARTESIAN },
  point: {
    layout: "cartesian",
    shapes: ["observations", "groups"],
    reference: "diagonal",
    slots: [
      CARTESIAN[0],
      { ...CARTESIAN[1], multi: false },
      CARTESIAN[2],
      slot("size", "size", MEASURE),
      slot("shape", "shape", CATEGORY),
      slot("shade", "shade", MEASURE),
      CARTESIAN[3],
    ],
  },
  box: {
    layout: "cartesian",
    shapes: ["distribution"],
    slots: [CARTESIAN[0], CARTESIAN[1], CARTESIAN[2], CARTESIAN[3]],
  },
  range: {
    layout: "cartesian",
    shapes: ["distribution"],
    slots: [CARTESIAN[0], CARTESIAN[1], CARTESIAN[2], CARTESIAN[3]],
  },
  ridge: {
    layout: "cartesian",
    shapes: ["histogram"],
    slots: [
      slot("x", "across", ANY, { required: true }),
      CARTESIAN[2],
      CARTESIAN[3],
    ],
  },
  heat: {
    layout: "matrix",
    shapes: ["grid"],
    slots: [
      slot("x", "columns", ANY, { required: true }),
      slot("y", "rows", ANY, { required: true }),
      slot("shade", "shade", ANY, { required: true }),
      slot("panels", "panels", ANY),
    ],
  },
  cells: {
    layout: "matrix",
    shapes: ["grid"],
    slots: [
      slot("x", "columns", ANY, { required: true }),
      slot("y", "rows", ANY, { required: true }),
      slot("shade", "shade", ANY, { required: true }),
      slot("panels", "panels", ANY),
    ],
  },
  radar: {
    layout: "polar",
    shapes: ["groups"],
    slots: [
      slot("x", "spokes", ANY, { required: true }),
      slot("y", "radius", MEASURE, { required: true }),
      slot("color", "colour", ANY),
      slot("panels", "panels", ANY),
    ],
  },
  link: {
    layout: "flow",
    shapes: ["flows"],
    slots: [
      slot("source", "from", CATEGORY, { required: true }),
      slot("target", "to", CATEGORY, { required: true }),
      slot("y", "weight", MEASURE),
    ],
  },
};

const TITLES: Record<MarkKind, string> = {
  point: "points",
  line: "lines",
  area: "filled lines",
  bar: "bars",
  box: "box plot",
  range: "ranges",
  ridge: "distributions",
  cells: "cells",
  heat: "density",
  radar: "radar",
  link: "flow",
};

export const MARK_DEFS: readonly MarkDef[] = MARK_KINDS.map(kind => ({
  kind,
  title: TITLES[kind],
  ...SHAPES[kind],
}));

export const markDef = (kind: MarkKind): MarkDef =>
  MARK_DEFS.find(d => d.kind === kind) ?? MARK_DEFS[1];

/** Marks that can draw the given data shape without changing rows/values. */
export const marksForShape = (shape: DataShape): MarkDef[] =>
  MARK_DEFS.filter(d => d.shapes.includes(shape));

/** The shape produced by a spec's data steps and slots, never by its mark. */
export function shapeOf(spec: ChartSpec): DataShape {
  const { encode, steps } = spec;
  if ((encode.source ?? "") !== "" && (encode.target ?? "") !== "")
    return "flows";
  if (steps.summarise !== undefined) return "groups";
  if ((steps.group ?? "") !== "" && steps.summarise === undefined) {
    const y = encode.y;
    const empty =
      y === undefined || (typeof y === "string" ? y === "" : y.length === 0);
    return empty ? "histogram" : "distribution";
  }
  if ((encode.shade ?? "") !== "") return "grid";
  return "observations";
}

/** Columns bound to one slot (y may hold several measures). */
export function slotColumns(spec: ChartSpec, key: SlotKey): string[] {
  if (key === "y" && typeof spec.encode.y !== "string")
    return [...(spec.encode.y ?? [])];
  const value = spec.encode[key];
  return typeof value === "string" && value !== "" ? [value] : [];
}
