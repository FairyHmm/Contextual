import type { ExploreSession } from "../../core/results/session.ts";
import {
  type SessionSource,
  browserSources,
  diskSources,
} from "../storage/sources.ts";

// Automatic session loading: source discovery, small run tables first, then
// frames for selected sessions that have none.

export async function allSources(): Promise<SessionSource[]> {
  return [...browserSources(), ...(await diskSources())];
}

export async function runTablesOf(
  sources: readonly SessionSource[],
): Promise<ExploreSession[]> {
  const loaded = await Promise.all(
    sources.map(src => (src.loadRuns ?? src.load)().catch(() => null)),
  );
  return loaded.filter((s): s is ExploreSession => s !== null);
}

export async function frameTablesOf(
  sessions: readonly ExploreSession[],
  sources: readonly SessionSource[],
): Promise<ExploreSession[]> {
  const loaded = await Promise.all(
    sessions.map(async s => {
      const src = sources.find(x => x.id === s.id);
      const full = await (src?.withFrames?.() ?? Promise.resolve(null)).catch(
        () => null,
      );
      return full !== null && full.frames.n > 0 ? full : null;
    }),
  );
  return loaded.filter((s): s is ExploreSession => s !== null);
}
