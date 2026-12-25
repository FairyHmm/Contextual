import type { Browser, Page } from "playwright";

import type { Entry } from "../core/methods/entries.ts";
import { timeWindowMs } from "../core/methods/protocol.ts";
import { select } from "../core/methods/select.ts";
import { openGraphs, sessionOf } from "./graphs.ts";
import { type App, VIEWPORT, appUrl, launch, startApp } from "./harness.ts";
import { type Row, collectRecords, createRunDir, writeRunLog } from "./log.ts";
import { banner, heading, paintTable, yellow } from "./paint.ts";
import {
  type Mode,
  header,
  sharedNote,
  skipNotes,
  summarize,
} from "./report.ts";
import { type Sample, measure, recordFrames } from "./sample.ts";
import { table } from "./table.ts";

export interface RunOptions {
  method: string | undefined;
  query: string | undefined;
  ns: number[];
  runs: number;
  motion: string;
  mode: Mode;
  /** `abba` reverses the entry order every other repeat (A B B A for two). */
  order: "forward" | "abba";
  /** Base folder for per-run CSVs; one timestamped folder per session. */
  logDir: string;
  /** Write the CSVs (default true; `--no-log` turns it off). */
  log: boolean;
  /** Open graphs.html with this session after the run (default false). */
  openGraphs?: boolean;
}

async function collect(
  page: Page,
  app: App,
  entries: Entry[],
  n: number,
  opts: RunOptions,
  budget: number,
): Promise<Map<string, Sample[]>> {
  const { mode } = opts;
  const { totalMs, warmupMs } = timeWindowMs(
    mode.timeBased,
    mode.seconds,
    mode.warmupSeconds,
  );
  const samples = new Map<string, Sample[]>();
  for (const e of entries) samples.set(e.name, []);
  for (let repeat = 1; repeat <= opts.runs; repeat++) {
    const ordered =
      opts.order === "abba" && repeat % 2 === 0
        ? entries.toReversed()
        : entries;
    for (const entry of ordered) {
      const label = `n=${n} run ${repeat}/${opts.runs} ${entry.name}`;
      if (process.stderr.isTTY) process.stderr.write(`\r${label}\u001b[K`);
      else console.error(label);
      const url = appUrl(
        app,
        entry,
        { n: String(n), seed: "1", motion: opts.motion },
        opts.query,
      );
      samples
        .get(entry.name)
        ?.push(
          await measure(
            page,
            url,
            { warmup: mode.warmup, frames: mode.frames, totalMs, warmupMs },
            budget,
          ),
        );
    }
  }
  if (process.stderr.isTTY) process.stderr.write("\r\u001b[K");
  return samples;
}

const metaOf = (
  browser: Browser,
  opts: RunOptions,
  mode: Mode,
  entries: Entry[],
): Record<string, unknown> => ({
  date: new Date().toISOString(),
  browser: "firefox",
  browserVersion: browser.version(),
  viewport: VIEWPORT,
  motion: opts.motion,
  ns: opts.ns,
  runs: opts.runs,
  order: opts.order,
  mode: mode.timeBased ? "time" : "frames",
  capHz: mode.capped ? mode.hz : 0,
  seconds: mode.seconds,
  frames: mode.frames,
  warmup: mode.timeBased ? mode.warmupSeconds : mode.warmup,
  methods: entries.map(e => e.name),
  prefs: {
    "layout.frame_rate": mode.capped ? mode.hz : 0,
    "privacy.reduceTimerPrecision": false,
  },
});

export async function run(opts: RunOptions): Promise<void> {
  const app = await startApp();
  const browser = await launch({
    "layout.frame_rate": opts.mode.capped ? opts.mode.hz : 0,
    "privacy.reduceTimerPrecision": false, // timer precision
  });
  try {
    const { entries, shared, dropped } = select(app.entries, opts);
    const page = await browser.newPage({ viewport: VIEWPORT });
    const mode = opts.mode;
    const budget = mode.capped ? 1000 / mode.hz : 0;
    const limit = mode.timeBased ? 0 : mode.warmup + mode.frames;
    const { totalMs, warmupMs } = timeWindowMs(
      mode.timeBased,
      mode.seconds,
      mode.warmupSeconds,
    );
    await page.addInitScript(recordFrames(limit, totalMs, warmupMs));

    const dir = opts.log ? await createRunDir(opts.logDir) : undefined;
    const runRecords: Row[] = [];
    const frameRecords: Row[] = [];
    const ctx = { mode, motion: opts.motion };
    const meta = metaOf(browser, opts, mode, entries);
    if (dir !== undefined) console.log(`\nlog: ${dir}`);

    const COLUMNS = header(mode, opts.runs);
    const HEADER = COLUMNS.map(c => c.name);
    console.log(
      banner({
        browser: "firefox",
        version: browser.version(),
        mode,
        runs: opts.runs,
        width: VIEWPORT.width,
        height: VIEWPORT.height,
        order: opts.order,
        motion: opts.motion,
      }),
    );
    const sharedWarning = sharedNote(shared, entries);
    if (sharedWarning !== null) console.log(yellow(sharedWarning));
    for (const note of skipNotes(dropped)) {
      console.log(yellow(note));
    }
    for (const n of opts.ns) {
      const samples = await collect(page, app, entries, n, opts, budget);
      collectRecords(entries, samples, ctx, n, runRecords, frameRecords);
      const rows = entries.map(e =>
        summarize(e.name, samples.get(e.name) ?? [], mode, opts.runs),
      );
      console.log(`\n${heading(n)}\n`);
      console.log(paintTable(table(HEADER, rows), COLUMNS, mode.capped));
      if (dir !== undefined) {
        await writeRunLog(dir, {
          runs: runRecords,
          frames: frameRecords,
          meta,
        });
      }
    }
    if (opts.openGraphs === true && runRecords.length > 0) {
      await openGraphs(browser, app, sessionOf(opts, mode, runRecords));
    }
  } finally {
    await browser.close();
    await app.close();
  }
}
