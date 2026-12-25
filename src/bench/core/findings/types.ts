import type { ExploreSession } from "../results/session.ts";
import type { ChartSpec } from "./spec.ts";

// The detector contract. A detector scans the loaded sessions for one generic
// shape and returns suggestions: a score, a sentence of evidence and a chart
// spec whose focus highlights what it found while keeping the context.
// Detectors know nothing about any particular finding.

export interface Suggestion {
  readonly kind: string;
  /** Roughly 0..1.5; only comparable within a kind. */
  readonly score: number;
  readonly reason: string;
  readonly spec: ChartSpec;
}

/** Stable identity of a suggestion for dedupe and picker keys. */
export const suggestionKey = (s: Suggestion): string => `${s.kind}|${s.reason}`;

export interface DetectContext {
  readonly sessions: readonly ExploreSession[];
}

export interface Detector {
  readonly id: string;
  readonly title: string;
  run(ctx: DetectContext): Suggestion[];
}
