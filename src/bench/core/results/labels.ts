// Human labels for explorer columns and sessions. Raw names stay option values;
// pickers group by kind and list unknown/custom columns last under their own
// names.

interface Info {
  readonly label: string;
  readonly short?: string;
  readonly group: string;
}

const SETUP = "Setup";
const TIME = "Frame time";
const SPLIT = "JS vs browser";

const INFO: Record<string, Info> = {
  name: { label: "method (family/name)", short: "Method", group: SETUP },
  family: { label: "family", group: SETUP },
  variant: { label: "family", group: SETUP },
  method: { label: "method", group: SETUP },
  condition: { label: "condition", group: SETUP },
  n: { label: "N (objects)", group: SETUP },
  run: { label: "run", group: SETUP },
  motion: { label: "motion", group: SETUP },
  mode: { label: "mode (frames / time)", group: SETUP },
  tag: { label: "session label", group: SETUP },
  session: { label: "session", group: SETUP },
  "cap-hz": { label: "refresh cap (Hz)", group: SETUP },
  "window-s": { label: "window (s)", group: SETUP },
  count: { label: "frames measured", group: SETUP },
  index: { label: "frame number", group: TIME },
  t: { label: "timestamp (ms)", group: TIME },
  interval: { label: "frame time (ms)", group: TIME },
  frame: { label: "typical frame time (ms)", short: "Frame", group: TIME },
  "frame-mean": { label: "mean frame time (ms)", group: TIME },
  "frame-p95": { label: "frame time p95 (ms)", short: "p95", group: TIME },
  "frame-p99": { label: "frame time p99 (ms)", short: "p99", group: TIME },
  "frame-max": { label: "slowest frame (ms)", short: "Max", group: TIME },
  tail: { label: "tail (p99 / typical)", group: TIME },
  refreshes: { label: "refreshes spanned", group: TIME },
  slot: { label: "vsync slots", group: TIME },
  window: { label: "time window (s)", group: TIME },
  refresh: { label: "60 Hz refresh", group: TIME },
  fps: { label: "instant fps", group: TIME },
  delivered: { label: "delivered fps", short: "FPS", group: TIME },
  dropped: { label: "dropped refreshes", short: "Drop/s", group: TIME },
  low1: { label: "1% low fps", short: "1% low", group: TIME },
  js: { label: "JS time (ms)", short: "JS", group: SPLIT },
  browser: { label: "browser time (ms)", short: "Browser", group: SPLIT },
  jsShare: { label: "JS share of frame", group: SPLIT },
  browserShare: { label: "browser share of frame", group: SPLIT },
};

const ORDER = [SETUP, TIME, SPLIT, "Custom"];

/** The family part of a method name (`2d/sprite` → `2d`). */
export const familyOf = (name: string): string => name.split(/[/ ]/)[0] ?? name;

export const columnLabel = (name: string): string => INFO[name]?.label ?? name;

/** Short terminal-table heading for a result column. */
export const shortLabel = (name: string): string =>
  INFO[name]?.short ?? columnLabel(name);

export interface ColumnGroup {
  readonly label: string;
  readonly items: readonly { readonly name: string; readonly label: string }[];
}

/** Columns bucketed for an <optgroup> picker, in a fixed group order. */
export function groupedColumns(names: readonly string[]): ColumnGroup[] {
  const by = new Map<string, { name: string; label: string }[]>();
  for (const name of names) {
    const g = INFO[name]?.group ?? "Custom";
    const a = by.get(g) ?? [];
    by.set(g, a);
    a.push({ name, label: columnLabel(name) });
  }
  return ORDER.flatMap(label => {
    const items = by.get(label);
    return items === undefined ? [] : [{ label, items }];
  });
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const two = (value: number): string => String(value).padStart(2, "0");

const dateText = (
  day: number,
  month: number,
  hour: string,
  minute: string,
): string => `${day} ${MONTHS[month] ?? ""} ${hour}:${minute}`;

/** "17 Dec 17:34" in the viewer's time zone; the raw text if not a date. */
export function stampOf(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return dateText(
    d.getDate(),
    d.getMonth(),
    two(d.getHours()),
    two(d.getMinutes()),
  );
}

const FOLDER_DATE = /bench-(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})/;

export interface SessionName {
  /** "line · frames" */
  readonly title: string;
  /** "19 Nov 06:34" (or the raw folder name when it has no timestamp) */
  readonly when: string;
  /** What differs between otherwise similar runs: "glow", "glyph=roll". */
  readonly note: string;
}

/**
 * Splits a session label into title and condition (`line frames · time ·
 * condition`); the second part is the time.
 */
export function sessionName(label: string): SessionName {
  const parts = label.split(" · ");
  const head = parts[0] ?? "";
  const m = /^(\S+) (\S+)$/.exec(head);
  if (parts.length < 2 || m === null)
    return { title: label, when: "", note: "" };
  const [, motion = "", mode = ""] = m;
  const folder = parts[1] ?? "";
  const d = FOLDER_DATE.exec(folder);
  const when =
    d === null
      ? folder
      : dateText(Number(d[3]), Number(d[2]) - 1, d[4] ?? "", d[5] ?? "");
  return {
    title: `${motion} · ${mode}`,
    when,
    note: parts.slice(2).join(" · "),
  };
}

/** Milliseconds of a disk session's folder timestamp; NaN when unknown. */
export function sessionTime(label: string): number {
  const m = FOLDER_DATE.exec(label);
  if (m === null) return Number.NaN;
  return Date.UTC(
    Number(m[1]),
    Number(m[2]) - 1,
    Number(m[3]),
    Number(m[4]),
    Number(m[5]),
  );
}

/** One line naming a session: "line · frames · glyphs · 13 Dec 10:52". */
export function fullName(label: string): string {
  const n = sessionName(label);
  return [n.title, n.note, n.when].filter(s => s !== "").join(" · ");
}
