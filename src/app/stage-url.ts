import { PARAM_KEYS, RUN_DEFAULTS } from "./params.ts";

/** Writes the stage URL's run params; the seed is the fixed baseline. */
export function stageQuery(
  values: { variant: string; method: string; n: number; motion: string },
  q: URLSearchParams = new URLSearchParams(),
): URLSearchParams {
  q.set(PARAM_KEYS.variant, values.variant);
  q.set(PARAM_KEYS.method, values.method);
  q.set(PARAM_KEYS.n, String(values.n));
  q.set(PARAM_KEYS.seed, String(RUN_DEFAULTS.seed));
  q.set(PARAM_KEYS.motion, values.motion);
  return q;
}
