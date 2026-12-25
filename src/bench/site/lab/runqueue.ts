import type { Entry } from "../../core/methods/entries.ts";
import { stageUrl } from "../../core/methods/gating";
import type { BenchOptions } from "../../core/methods/protocol.ts";
import { isRecord } from "../../core/results/guard.ts";
import { loadSession, saveSession } from "../storage/store.ts";

// The queue: loads each config into the stage iframe in turn and waits for
// the stage to report it done. The stage appends its own result to the
// session store; this module only sequences the configs and records
// timeouts/errors the stage never reported.

export interface QueueConfig {
  entries: Entry[];
  ns: number[];
  repeats: number;
  order: string;
  motion: string;
  query: string;
  bench: BenchOptions;
  timeoutMs: number;
}

interface Notice {
  type: string;
  session: string;
}

function noticeOf(data: unknown): Notice | null {
  if (!isRecord(data)) return null;
  const type = data["type"];
  const session = data["session"];
  return typeof type === "string" && typeof session === "string"
    ? { type, session }
    : null;
}

/**
 * Waits for the stage iframe to report the current config done, failed, or
 * stopped.
 */
function waitResult(
  frame: HTMLIFrameElement,
  sessionId: string,
  timeoutMs: number,
  signal: AbortSignal,
): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const finish = (): void => {
      window.clearTimeout(timer);
      window.removeEventListener("message", onMessage);
      signal.removeEventListener("abort", onAbort);
    };
    const timer = window.setTimeout(() => {
      finish();
      reject(new Error("timeout waiting for the stage"));
    }, timeoutMs);
    const onAbort = (): void => {
      finish();
      reject(new Error("stopped"));
    };
    const onMessage = (event: MessageEvent): void => {
      if (event.origin !== location.origin) return;
      if (event.source !== frame.contentWindow) return;
      const notice = noticeOf(event.data);
      if (notice === null || notice.session !== sessionId) return;
      finish();
      if (notice.type === "contextual-bench-error") {
        reject(new Error("stage reported an error (see graphs)"));
      } else {
        resolve();
      }
    };
    window.addEventListener("message", onMessage);
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

interface Step {
  n: number;
  repeat: number;
  entry: Entry;
}

/**
 * Every (N, repeat, method) config in run order: repeats outer, methods inner,
 * reversed on even repeats under abba.
 */
function steps(cfg: QueueConfig): Step[] {
  const out: Step[] = [];
  for (const n of cfg.ns) {
    for (let repeat = 1; repeat <= cfg.repeats; repeat += 1) {
      const ordered =
        cfg.order === "abba" && repeat % 2 === 0
          ? cfg.entries.toReversed()
          : cfg.entries;
      for (const entry of ordered) out.push({ n, repeat, entry });
    }
  }
  return out;
}

/**
 * Runs configs in order, reporting progress via `onStatus`. Aborting `signal`
 * cuts the current measurement short and resolves true; measured data stays.
 */
export async function runQueue(
  frame: HTMLIFrameElement,
  cfg: QueueConfig,
  sessionId: string,
  onStatus: (s: string) => void,
  signal: AbortSignal,
): Promise<boolean> {
  const all = steps(cfg);
  frame.style.display = "";
  for (const [i, step] of all.entries()) {
    if (signal.aborted) break;
    const { n, repeat, entry } = step;
    onStatus(
      `n=${n} run ${repeat}/${cfg.repeats} ${entry.name} (${i + 1}/${all.length})`,
    );
    frame.src = stageUrl(entry, {
      n,
      motion: cfg.motion,
      query: cfg.query,
      bench: { ...cfg.bench, run: repeat },
    });
    try {
      await waitResult(frame, sessionId, cfg.timeoutMs, signal);
    } catch (error) {
      if (signal.aborted) break;
      const session = loadSession(sessionId);
      if (session !== null) {
        session.errors.push(
          `${entry.name} n=${n} run ${repeat}: ${String(error)}`,
        );
        saveSession(session);
      }
      onStatus(`! ${entry.name} n=${n}: ${String(error)}`);
    }
  }
  if (signal.aborted) frame.src = "about:blank";
  return signal.aborted;
}
