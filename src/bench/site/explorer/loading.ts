import type { PickedFile } from "../../core/results/files.ts";
import { sessionTime } from "../../core/results/labels.ts";
import type { ExploreSession } from "../../core/results/session.ts";

// Pulling bench sessions in: browser-relative files, sources, and the merge
// rule that keeps one entry per session.

/**
 * Opening another folder adds to the list; a session already loaded is
 * replaced.
 */
export function addSessions(
  have: readonly ExploreSession[],
  more: readonly ExploreSession[],
): ExploreSession[] {
  const ids = new Set(more.map(s => s.id));
  return [...have.filter(s => !ids.has(s.id)), ...more].sort(newestFirst);
}

/** Loads items one by one, reporting progress and skipping failures. */
export async function loadEach<T, R>(
  items: readonly T[],
  load: (item: T) => Promise<R | null>,
  progress: (text: string) => void,
): Promise<R[]> {
  const out: R[] = [];
  for (const [i, item] of items.entries()) {
    progress(`Loading ${i + 1} of ${items.length}…`);
    const r = await load(item).catch(() => null);
    if (r !== null) out.push(r);
  }
  return out;
}

export const asPicked = (files: FileList): PickedFile[] =>
  Array.from(files, f => ({
    path: f.webkitRelativePath === "" ? f.name : f.webkitRelativePath,
    text: () => f.text(),
  }));

const newestFirst = (a: ExploreSession, b: ExploreSession): number => {
  const ta = sessionTime(a.label);
  const tb = sessionTime(b.label);
  return Number.isNaN(ta) || Number.isNaN(tb) ? 0 : tb - ta;
};

/** The newest loaded run. */
export function initialSession(
  loaded: readonly ExploreSession[],
): ExploreSession | undefined {
  return [...loaded].sort(newestFirst)[0];
}
