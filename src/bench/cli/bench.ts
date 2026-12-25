import { parseArgs } from "node:util";

import { list } from "../core/methods/entries.ts";
import {
  FILTER_FLAGS,
  FILTER_HELP,
  MOTION_FLAG,
  MOTION_HELP,
  count,
  motionOf,
} from "./harness.ts";
import { DEFAULT_LOG_DIR } from "./log.ts";
import { type Mode } from "./report.ts";
import { run } from "./run.ts";

const COMMON = `${FILTER_HELP}
${MOTION_HELP}
  --n 1000,5000    object counts (default 1000,5000)
  --runs 1         repeats per case, interleaved; adds a min-max Range column
  --order forward|abba  repeat order (default: forward); abba reverses the
                        entry order every other repeat (A B B A for two)
  --log-dir <dir>  base folder for run data (default: ${DEFAULT_LOG_DIR});
                    one timestamped folder per session
  --no-log         skip writing the run CSVs
  --open-graphs    after the run, open graphs.html in the bench browser with
                    this session's results (close the tab to exit)`;

const LOG_FLAGS = {
  "log-dir": { type: "string" },
  "no-log": { type: "boolean" },
  "open-graphs": { type: "boolean" },
} as const;

const HELP = `pnpm bench <command> [options]

Commands:
  time     capped 60 Hz time window — perceived smoothness (FPS + dropped vsyncs)
  frames   uncapped fixed frame count — cost and the same scene state

Run "pnpm bench time --help" or "pnpm bench frames --help" for options.`;

const TIME_HELP = `pnpm bench time [options]

${COMMON}
  --seconds 5      measured window in seconds (default 5)
  --warmup 2       warm-up in seconds (default 2)
  --hz 60          refresh cap in Hz (default 60)`;

const FRAMES_HELP = `pnpm bench frames [options]

${COMMON}
  --frames 300     measured frames (default 300)
  --warmup 60      warm-up frames (default 60)`;

const positive = (s: string | undefined, name: string): number => {
  const n = Number(s);
  if (!Number.isFinite(n) || n <= 0) throw new Error(`bad ${name}: ${s}`);
  return n;
};

const nonNeg = (s: string | undefined, name: string): number => {
  const n = Number(s);
  if (!Number.isFinite(n) || n < 0) throw new Error(`bad ${name}: ${s}`);
  return n;
};

const whole = (s: string | undefined, name: string): number => {
  const n = Number(s);
  if (!Number.isInteger(n) || n <= 0) throw new Error(`bad ${name}: ${s}`);
  return n;
};

const orderOf = (s: string | undefined): "forward" | "abba" => {
  if (s === undefined || s === "forward") return "forward";
  if (s === "abba") return "abba";
  throw new Error(`unknown order ${s}. Available: forward, abba`);
};

interface CommonValues {
  method?: string | undefined;
  query?: string | undefined;
  n?: string | undefined;
  runs?: string | undefined;
  motion?: string | undefined;
  order?: string | undefined;
  "log-dir"?: string | undefined;
  "no-log"?: boolean | undefined;
  "open-graphs"?: boolean | undefined;
}

const commonOf = (values: CommonValues) => ({
  method: values.method,
  query: values.query,
  ns: list(values.n).map(count),
  runs: whole(values.runs, "runs"),
  motion: motionOf(values.motion),
  order: orderOf(values.order),
  logDir: values["log-dir"] ?? DEFAULT_LOG_DIR,
  log: values["no-log"] !== true,
  openGraphs: values["open-graphs"] === true,
});

const command = process.argv[2];
if (command === undefined || command === "--help" || command === "-h") {
  console.log(HELP);
  process.exit(0);
}
if (command !== "time" && command !== "frames") {
  console.error(`unknown command: ${command}`);
  console.log(HELP);
  process.exit(1);
}

if (command === "time") {
  const { values } = parseArgs({
    args: process.argv.slice(3),
    options: {
      ...FILTER_FLAGS,
      ...MOTION_FLAG,
      ...LOG_FLAGS,
      n: { type: "string", default: "1000,5000" },
      runs: { type: "string", default: "1" },
      order: { type: "string", default: "forward" },
      seconds: { type: "string", default: "5" },
      warmup: { type: "string", default: "2" },
      hz: { type: "string", default: "60" },
      help: { type: "boolean", short: "h" },
    },
  });
  if (values.help === true) {
    console.log(TIME_HELP);
    process.exit(0);
  }
  const mode: Mode = {
    capped: true,
    timeBased: true,
    hz: whole(values.hz, "hz"),
    seconds: positive(values.seconds, "seconds"),
    warmupSeconds: nonNeg(values.warmup, "warmup"),
    frames: 0,
    warmup: 0,
  };
  await run({ ...commonOf(values), mode });
} else {
  const { values } = parseArgs({
    args: process.argv.slice(3),
    options: {
      ...FILTER_FLAGS,
      ...MOTION_FLAG,
      ...LOG_FLAGS,
      n: { type: "string", default: "1000,5000" },
      runs: { type: "string", default: "1" },
      order: { type: "string", default: "forward" },
      frames: { type: "string", default: "300" },
      warmup: { type: "string", default: "60" },
      help: { type: "boolean", short: "h" },
    },
  });
  if (values.help === true) {
    console.log(FRAMES_HELP);
    process.exit(0);
  }
  const mode: Mode = {
    capped: false,
    timeBased: false,
    hz: 0,
    seconds: 0,
    warmupSeconds: 0,
    frames: whole(values.frames, "frames"),
    warmup: whole(values.warmup, "warmup"),
  };
  await run({ ...commonOf(values), mode });
}
