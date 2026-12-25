import { readFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { parseArgs } from "node:util";

import { BUILTIN_DETECTORS, discover } from "../core/findings/discover.ts";
import { labelOf } from "../core/results/files.ts";
import {
  type ExploreSession,
  sessionFromCsv,
} from "../core/results/session.ts";
import { findSessionDirs } from "./session-dirs.ts";

// Prints view discovery findings from bench logs:
//   node src/bench/cli/discover.ts <folder>... [--top 4] [--time] [--json]
// A session is any directory holding runs.csv and frames.csv; detectors are
// shared with explore.html.

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    top: { type: "string", default: "4" },
    time: { type: "boolean", default: false },
    json: { type: "boolean", default: false },
  },
});

async function load(dir: string, root: string): Promise<ExploreSession> {
  const [runs, frames] = await Promise.all([
    readFile(join(dir, "runs.csv"), "utf8"),
    readFile(join(dir, "frames.csv"), "utf8"),
  ]);
  const rel = relative(root, dir) || dir;
  return sessionFromCsv(rel, labelOf(runs, rel), runs, frames);
}

async function main(): Promise<void> {
  if (positionals.length === 0) {
    console.error(
      "usage: node src/bench/cli/discover.ts <folder>... [--top N] [--time] [--json]",
    );
    process.exitCode = 2;
    return;
  }
  const rawTop = values.top ?? "4";
  const topPer = Number(rawTop);
  if (!Number.isInteger(topPer) || topPer <= 0) {
    console.error(`bad --top "${rawTop}"; expected a positive integer`);
    process.exitCode = 2;
    return;
  }
  const sessions: ExploreSession[] = [];
  for (const root of positionals)
    for (const dir of await findSessionDirs(root))
      sessions.push(await load(dir, root));
  const timing = values.time
    ? (id: string, count: number, ms: number): void => {
        console.error(
          `${id.padEnd(14)} ${count} candidates ${ms.toFixed(0)} ms`,
        );
      }
    : undefined;
  const found = discover(sessions, BUILTIN_DETECTORS, topPer, timing);
  if (values.json) {
    console.log(JSON.stringify(found, null, 2));
    return;
  }
  console.log(
    `${sessions.length} sessions, ${found.suggestions.length} suggestions`,
  );
  for (const s of found.suggestions)
    console.log(`${s.kind.padEnd(13)} ${s.score.toFixed(2)}  ${s.reason}`);
  for (const e of found.errors) console.error(`detector error: ${e}`);
}

await main();
