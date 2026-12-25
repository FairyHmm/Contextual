import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { delimiter, join, relative, resolve } from "node:path";

import type { Plugin } from "vite";

import { findSessionDirs } from "../src/bench/cli/session-dirs.ts";

// Dev-server only: lists discovered session folders and serves their
// runs.csv/frames.csv. Roots: the repo's out/logs plus BENCH_LOG_ROOTS
// (PATH-separated). Ids are positions in the listing, never paths.

export interface DiskSession {
  /**
   * Position in the listing, as served (stable while the folders do not
   * change).
   */
  readonly id: string;
  /** The folder. */
  readonly dir: string;
  /** Path below its root, for display. */
  readonly name: string;
  readonly mtime: number;
}

const FILES = new Set(["runs.csv", "frames.csv"]);
/** Every session folder under the roots, newest first. */
export async function listSessions(
  roots: readonly string[],
): Promise<DiskSession[]> {
  const found: { dir: string; name: string }[] = [];
  for (const root of roots) {
    for (const dir of await findSessionDirs(root)) {
      found.push({ dir, name: relative(root, dir) || dir });
    }
  }
  const withTime = await Promise.all(
    found.map(async f => ({
      ...f,
      mtime: (await stat(join(f.dir, "runs.csv"))).mtimeMs,
    })),
  );
  return withTime
    .toSorted((a, b) => b.mtime - a.mtime)
    .map((f, i) => ({ id: String(i), ...f }));
}

/** The default roots: out/logs next to the config, plus BENCH_LOG_ROOTS. */
export function rootsFrom(env: string | undefined, base: string): string[] {
  const extra = (env ?? "").split(delimiter).filter(s => s !== "");
  return [resolve(base, "out/logs"), ...extra.map(s => resolve(s))];
}

/** "/__bench/sessions/3/runs.csv" → { id: "3", file: "runs.csv" }, else null. */
export function parseFileUrl(
  path: string,
): { id: string; file: string } | null {
  const m = /^\/__bench\/sessions\/(\d+)\/([\w.]+)$/.exec(path);
  const [, id, file] = m ?? [];
  return id !== undefined && file !== undefined && FILES.has(file)
    ? { id, file }
    : null;
}

export function benchSessions(roots: readonly string[]): Plugin {
  let listing: DiskSession[] = [];
  return {
    name: "bench-sessions",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = (req.url ?? "").split("?")[0] ?? "";
        if (path === "/__bench/sessions") {
          void listSessions(roots).then(list => {
            listing = list;
            res.setHeader("content-type", "application/json");
            res.end(
              JSON.stringify(
                list.map(s => ({ id: s.id, name: s.name, mtime: s.mtime })),
              ),
            );
          });
          return;
        }
        const file = parseFileUrl(path);
        const session = file === null ? undefined : listing[Number(file.id)];
        if (file === null || session === undefined) {
          next();
          return;
        }
        res.setHeader("content-type", "text/csv");
        createReadStream(join(session.dir, file.file)).pipe(res);
      });
    },
  };
}
