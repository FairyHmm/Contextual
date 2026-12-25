import { type ExploreSession, sessionFromCsv } from "./session.ts";
import { parseCsv, textCol } from "./table.ts";

// Finds bench sessions among picked files and loads them. A session is a
// folder holding runs.csv and frames.csv (what the harness writes); a folder
// picker hands over every file below the chosen root, so one pick can bring
// in many sessions, or all of them.

export interface PickedFile {
  /** Path relative to the picked root, "/"-separated. */
  readonly path: string;
  readonly text: () => Promise<string>;
}

export interface SessionFiles {
  readonly dir: string;
  readonly runs: PickedFile;
  readonly frames: PickedFile;
}

const dirOf = (path: string): string => {
  const slash = path.lastIndexOf("/");
  return slash < 0 ? "" : path.slice(0, slash);
};
const baseOf = (path: string): string => path.slice(path.lastIndexOf("/") + 1);

/** The folders that hold both runs.csv and frames.csv, in path order. */
export function sessionDirs(files: readonly PickedFile[]): SessionFiles[] {
  const runs = new Map<string, PickedFile>();
  const frames = new Map<string, PickedFile>();
  for (const f of files) {
    if (baseOf(f.path) === "runs.csv") runs.set(dirOf(f.path), f);
    else if (baseOf(f.path) === "frames.csv") frames.set(dirOf(f.path), f);
  }
  const out: SessionFiles[] = [];
  for (const [dir, r] of runs) {
    const fr = frames.get(dir);
    if (fr !== undefined) out.push({ dir, runs: r, frames: fr });
  }
  return out.sort((a, b) => a.dir.localeCompare(b.dir));
}

/** The parent folder ("glyphs", "glow run") when it is not just a container. */
function conditionOf(dir: string): string {
  const parts = dir.split("/");
  const parent = parts.length > 1 ? (parts[parts.length - 2] ?? "") : "";
  return parent === "" || /^logs?$/i.test(parent) || /^bench-/i.test(parent)
    ? ""
    : parent;
}

/** "line frames · bench-2026… · glyphs" from runs.csv and the folder path. */
export function labelOf(runsCsv: string, dir: string): string {
  const t = parseCsv(runsCsv.split("\n").slice(0, 3).join("\n"));
  const motion = textCol(t, "motion")[0] ?? "?";
  const mode = textCol(t, "mode")[0] ?? "?";
  const cond = conditionOf(dir);
  return `${motion} ${mode} · ${baseOf(dir)}${cond === "" ? "" : ` · ${cond}`}`;
}

export async function loadSessionDir(
  sf: SessionFiles,
): Promise<ExploreSession> {
  const [runsCsv, framesCsv] = await Promise.all([
    sf.runs.text(),
    sf.frames.text(),
  ]);
  return sessionFromCsv(sf.dir, labelOf(runsCsv, sf.dir), runsCsv, framesCsv);
}
