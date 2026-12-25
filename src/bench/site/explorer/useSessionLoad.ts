import { useEffect, useRef, useState } from "preact/hooks";

import { loadSessionDir, sessionDirs } from "../../core/results/files.ts";
import type { ExploreSession } from "../../core/results/session.ts";
import type { SessionSource } from "../storage/sources.ts";
import { addSessions, asPicked, initialSession, loadEach } from "./loading.ts";
import { allSources, frameTablesOf, runTablesOf } from "./source-load.ts";

// The explorer's session list: automatic source discovery, runs first, then
// frames for selected sessions, plus manual sources and folder picks.

export interface SessionLoad {
  readonly sessions: readonly ExploreSession[];
  readonly sources: readonly SessionSource[];
  readonly busy: string;
  readonly loadFolder: (files: FileList) => void;
  readonly loadSources: (list: readonly SessionSource[]) => void;
}

export function useSessionLoad(
  selected: readonly string[],
  onRuns: (loaded: readonly ExploreSession[]) => void,
): SessionLoad {
  const [sessions, setSessions] = useState<readonly ExploreSession[]>([]);
  const [sources, setSources] = useState<readonly SessionSource[]>([]);
  const [busy, setBusy] = useState("");
  const triedFrames = useRef(new Set<string>());

  const receive = (loaded: readonly ExploreSession[], focus: boolean): void => {
    setSessions(prev => addSessions(prev, loaded));
    const first = initialSession(loaded);
    if (first !== undefined) {
      onRuns(
        focus
          ? loaded
          : sessions.some(s => selected.includes(s.id))
            ? []
            : [first],
      );
    }
  };

  const load = async <T>(
    items: readonly T[],
    one: (item: T) => Promise<ExploreSession | null>,
    focus: boolean,
  ): Promise<void> => {
    const loaded = await loadEach<T, ExploreSession>(items, one, setBusy);
    setBusy("");
    if (loaded.length > 0) receive(loaded, focus);
  };

  const loadSourceList = (
    list: readonly SessionSource[],
    focus: boolean,
  ): void => {
    void load(list, s => s.load(), focus);
  };

  const loadFolder = (files: FileList): void => {
    void (async () => {
      const dirs = sessionDirs(asPicked(files));
      if (dirs.length === 0) {
        setBusy(
          "That folder has no session (a folder with runs.csv and frames.csv).",
        );
        return;
      }
      await load(dirs, loadSessionDir, false);
    })();
  };

  const loadSources = (list: readonly SessionSource[]): void => {
    loadSourceList(list, false);
  };

  useEffect(() => {
    let alive = true;
    void (async () => {
      const all = await allSources();
      if (!alive) return;
      setSources(all);
      const wanted = new URLSearchParams(location.search).get("session");
      const hit =
        wanted === null
          ? undefined
          : all.find(s => s.id === `browser:${wanted}`);
      if (hit !== undefined) {
        loadSourceList([hit], true);
        return;
      }
      if (all.length === 0) return;
      setBusy(`Loading ${all.length} runs…`);
      const ok = await runTablesOf(all);
      if (!alive) return;
      setBusy("");
      setSessions(prev => addSessions(prev, ok));
      onRuns(ok);
    })();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const picked = new Set(selected);
    const need = sessions.filter(
      s =>
        s.frames.n === 0 &&
        picked.has(s.id) &&
        !triedFrames.current.has(s.id) &&
        sources.some(src => src.id === s.id && src.withFrames !== undefined),
    );
    if (need.length === 0) return;
    for (const s of need) triedFrames.current.add(s.id);
    setBusy(`Loading frames (${need.length})…`);
    void frameTablesOf(need, sources).then(ok => {
      if (ok.length > 0) setSessions(prev => addSessions(prev, ok));
      setBusy("");
    });
  }, [sessions, sources, selected]);

  return { sessions, sources, busy, loadFolder, loadSources };
}
