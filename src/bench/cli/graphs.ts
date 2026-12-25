import type { Browser } from "playwright";

import type { BenchRun, BenchSession } from "../core/results/bench.ts";
import {
  DEFAULT_CHARTS,
  RUN_NUMBER_FIELDS,
  isRunNumbers,
} from "../core/results/bench.ts";
import { sessionKey } from "../core/results/keys.ts";
import { type App, VIEWPORT } from "./harness.ts";
import type { Row } from "./log.ts";
import type { Mode } from "./report.ts";

// The bench suite's graphs handoff (`--open-graphs`): converts the collected
// CSV rows to the graphs page's session shape and opens the tab. Kept out of
// run.ts so that file stays the collection loop only.

const numOf = (row: Row, key: string): number => {
  const v = Number(row[key]);
  return Number.isFinite(v) ? v : 0;
};

const numbersOf = (
  row: Row,
): Pick<BenchRun, (typeof RUN_NUMBER_FIELDS)[number]> => {
  const out = Object.fromEntries(
    RUN_NUMBER_FIELDS.map(key => [key, numOf(row, key)]),
  );
  if (!isRunNumbers(out)) throw new Error("row is missing numeric run fields");
  return out;
};

/** The collected CSV rows as the graphs page's session store shape. */
export function sessionOf(
  opts: {
    motion: string;
    query?: string | undefined;
    order: string;
    runs: number;
  },
  mode: Mode,
  rows: readonly Row[],
): BenchSession {
  const results: BenchRun[] = rows.map(row => ({
    variant: row["variant"] ?? "",
    method: row["method"] ?? "",
    name: `${row["variant"] ?? ""}/${row["method"] ?? ""}`,
    ...numbersOf(row),
  }));
  return {
    id: `suite-${Date.now().toString(36)}`,
    createdAt: new Date().toISOString(),
    mode: mode.timeBased ? "time" : "frames",
    motion: opts.motion,
    query: opts.query ?? "",
    order: opts.order,
    runs: opts.runs,
    hz: mode.capped ? mode.hz : 0,
    seconds: mode.seconds,
    warmupSeconds: mode.warmupSeconds,
    frames: mode.frames,
    warmupFrames: mode.warmup,
    charts: [...DEFAULT_CHARTS],
    done: true,
    results,
    errors: [],
  };
}

/**
 * Opens graphs.html with this session in localStorage and waits until the tab
 * closes.
 */
export async function openGraphs(
  browser: Browser,
  app: App,
  session: BenchSession,
): Promise<void> {
  const url = `${app.base}graphs.html?session=${session.id}`;
  const page = await browser.newPage({ viewport: VIEWPORT });
  await page.goto(app.base);
  await page.evaluate(
    (arg: { key: string; value: string }) => {
      localStorage.setItem(arg.key, arg.value);
    },
    { key: sessionKey(session.id), value: JSON.stringify(session) },
  );
  console.log(`\ngraphs: ${url}\nclose the graphs tab to exit`);
  await page.goto(url);
  await page.waitForEvent("close", { timeout: 0 });
}
