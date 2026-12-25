import {
  browserName,
  browserSession,
} from "../../core/results/browser-session.ts";
import { labelOf } from "../../core/results/files.ts";
import { stampOf } from "../../core/results/labels.ts";
import {
  type ExploreSession,
  sessionFromCsv,
} from "../../core/results/session.ts";
import { framesOf } from "./framestore.ts";
import { loadSession, sessionIds } from "./store.ts";

// Where explorer sessions come from without anyone typing or picking a path:
// runs measured in this browser (the runner's session store plus the frame
// store), and, under the dev server, the session folders on this machine.
// Browser-only: storage and fetch adapters stay on the page side of analysis.

export interface SessionSource {
  /** The id the loaded session will have (so loaded ones can be hidden). */
  readonly id: string;
  readonly title: string;
  readonly detail: string;
  readonly kind: "browser" | "disk";
  readonly load: () => Promise<ExploreSession | null>;
  /** Small summary table first; frames are fetched when a chart needs them. */
  readonly loadRuns?: () => Promise<ExploreSession | null>;
  readonly withFrames?: () => Promise<ExploreSession | null>;
}

async function loadBrowser(id: string): Promise<ExploreSession | null> {
  const s = loadSession(id);
  if (s === null) return null;
  return browserSession(s, await framesOf(id));
}

/** Runs before this date were measured before the frame store existed. */
const FRAMES_SINCE = "2026-12-22";

const noStoredFrames = (createdAt: string): boolean => {
  const day = createdAt.slice(0, 10);
  return day === "" || day < FRAMES_SINCE;
};

/** Sessions run from the runner page in this browser, newest first. */
export function browserSources(): SessionSource[] {
  const out: SessionSource[] = [];
  // sessionIds() already orders newest first; just load each once.
  for (const id of sessionIds()) {
    const s = loadSession(id);
    if (s === null) continue;
    const detail = [
      `${s.results.length} runs`,
      ...(noStoredFrames(s.createdAt) ? ["no stored frames"] : []),
      ...(s.query === "" ? [] : [s.query]),
    ].join(" · ");
    out.push({
      id: `browser:${s.id}`,
      title: browserName(s),
      detail,
      kind: "browser",
      load: () => loadBrowser(s.id),
      loadRuns: () => {
        const current = loadSession(s.id);
        return Promise.resolve(
          current === null ? null : browserSession(current, []),
        );
      },
      withFrames: () => loadBrowser(s.id),
    });
  }
  return out;
}

interface DiskEntry {
  readonly id: string;
  readonly name: string;
  readonly mtime: number;
}

const isEntry = (x: unknown): x is DiskEntry =>
  typeof x === "object" &&
  x !== null &&
  "id" in x &&
  "name" in x &&
  "mtime" in x &&
  typeof x.id === "string" &&
  typeof x.name === "string" &&
  typeof x.mtime === "number";

function diskSource(e: DiskEntry): SessionSource {
  const base = `/__bench/sessions/${e.id}`;
  const id = `disk:${e.name}`;
  let runs = "";
  let label = "";
  const loadRuns = async (): Promise<ExploreSession | null> => {
    const res = await fetch(`${base}/runs.csv`);
    if (!res.ok) return null;
    runs = await res.text();
    label = labelOf(runs, e.name);
    return sessionFromCsv(id, label, runs, "");
  };
  const withFrames = async (): Promise<ExploreSession | null> => {
    if (runs === "") {
      const first = await loadRuns();
      if (first === null) return null;
    }
    const res = await fetch(`${base}/frames.csv`);
    if (!res.ok) return null;
    return sessionFromCsv(id, label, runs, await res.text());
  };
  const load = async (): Promise<ExploreSession | null> => {
    const first = await loadRuns();
    return first === null ? null : withFrames();
  };
  return {
    id,
    title: e.name,
    detail: stampOf(new Date(e.mtime).toISOString()),
    kind: "disk",
    load,
    loadRuns,
    withFrames,
  };
}

/** Session folders the dev server can see; empty when it is not running one. */
export async function diskSources(): Promise<SessionSource[]> {
  try {
    const res = await fetch("/__bench/sessions");
    if (!res.ok) return [];
    const list: unknown = await res.json();
    if (!Array.isArray(list)) return [];
    return list.filter(isEntry).map(diskSource);
  } catch {
    return [];
  }
}
