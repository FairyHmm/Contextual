import { DEFAULT_HZ } from "../../core/methods/protocol.ts";
import {
  type BenchRun,
  type BenchSession,
  DEFAULT_CHARTS,
  isRunNumbers,
} from "../../core/results/bench.ts";
import { isRecord } from "../../core/results/guard.ts";
import { KEY_PREFIX, sessionKey } from "../../core/results/keys.ts";

// Sessions live in localStorage under one key each, shared by the runner page,
// stage iframe and graphs tab. The bench suite writes the same key shape from
// Node when `--open-graphs` is passed.

function isBenchRun(x: unknown): x is BenchRun {
  if (!isRecord(x)) return false;
  if (
    typeof x["variant"] !== "string" ||
    typeof x["method"] !== "string" ||
    typeof x["name"] !== "string"
  ) {
    return false;
  }
  return isRunNumbers(x);
}

function isBenchSession(x: unknown): x is BenchSession {
  if (!isRecord(x)) return false;
  if (typeof x["id"] !== "string") return false;
  if (x["mode"] !== "time" && x["mode"] !== "frames") return false;
  const results = x["results"];
  if (!Array.isArray(results) || !results.every(isBenchRun)) return false;
  const errors = x["errors"];
  return Array.isArray(errors) && errors.every(e => typeof e === "string");
}

/**
 * Fills the optional meta fields a stored session may have been written
 * without.
 */
function normalize(s: BenchSession): BenchSession {
  return {
    id: s.id,
    mode: s.mode,
    results: s.results,
    errors: s.errors,
    createdAt: s.createdAt || "",
    motion: s.motion || "line",
    query: s.query || "",
    order: s.order || "forward",
    runs: s.runs || 0,
    hz: s.hz || (s.mode === "time" ? DEFAULT_HZ : 0),
    seconds: s.seconds || 0,
    warmupSeconds: s.warmupSeconds || 0,
    frames: s.frames || 0,
    warmupFrames: s.warmupFrames || 0,
    charts: s.charts.length > 0 ? s.charts : [...DEFAULT_CHARTS],
    done: s.done,
  };
}

/**
 * Writes the whole session (the runner and the bench suite write, stage
 * appends).
 */
export function saveSession(session: BenchSession): void {
  localStorage.setItem(sessionKey(session.id), JSON.stringify(session));
}

/** Reads one session, or null when absent or not a valid stored session. */
export function loadSession(id: string): BenchSession | null {
  const raw = localStorage.getItem(sessionKey(id));
  if (raw === null) return null;
  const parsed: unknown = JSON.parse(raw);
  return isBenchSession(parsed) ? normalize(parsed) : null;
}

/** Every stored session id, most recently created first. */
export function sessionIds(): string[] {
  const found: { id: string; createdAt: string }[] = [];
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    if (key === null || !key.startsWith(KEY_PREFIX)) continue;
    const id = key.slice(KEY_PREFIX.length);
    found.push({ id, createdAt: loadSession(id)?.createdAt ?? "" });
  }
  return found
    .toSorted((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(f => f.id);
}

/** The session created by `meta` if one exists, else a fresh empty one, saved. */
export function ensureSession(meta: BenchSession): BenchSession {
  const existing = loadSession(meta.id);
  if (existing !== null) return existing;
  saveSession(meta);
  return meta;
}

/** Appends one run result to its session (the stage's single write). */
export function appendResult(
  sessionId: string,
  run: BenchRun,
  meta: BenchSession,
): void {
  const session = loadSession(sessionId) ?? ensureSession(meta);
  session.results.push(run);
  saveSession(session);
}

/** Appends an error note to its session (the stage's failure path). */
export function appendError(
  sessionId: string,
  message: string,
  meta: BenchSession,
): void {
  const session = loadSession(sessionId) ?? ensureSession(meta);
  session.errors.push(message);
  saveSession(session);
}

/**
 * Follows one stored session: calls `onChange` now and whenever its stored JSON
 * changes (same tab, other tab, periodic check). Returns an unsubscribe fn.
 */
export function watchSession(
  id: string,
  onChange: (session: BenchSession | null) => void,
  intervalMs = 600,
): () => void {
  const key = sessionKey(id);
  let last: string | null = null;
  let first = true;
  const check = (): void => {
    const raw = localStorage.getItem(key);
    if (!first && raw === last) return;
    first = false;
    last = raw;
    onChange(loadSession(id));
  };
  check();
  const timer = window.setInterval(check, intervalMs);
  window.addEventListener("storage", check);
  return () => {
    window.clearInterval(timer);
    window.removeEventListener("storage", check);
  };
}
