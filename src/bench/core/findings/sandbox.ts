import { numCol, textCol } from "../results/table.ts";
import { corr, mean, median, quantile, stdev } from "../stats/math.ts";
import { groupRows, rowsWhere } from "../stats/query.ts";
import { aggregate, ecdf, histogram } from "../stats/stats.ts";
import { frameCells } from "./cells.ts";
import { DEFAULT_SPEC } from "./spec.ts";

// The one place user-authored code is compiled. Columns, detectors and plots
// are the user's own JS, kept in their own browser storage and run locally;
// that is the feature (the built-ins never cover every pattern). Compilation
// errors throw a readable message; call sites catch and report them.

type Fn = (...args: unknown[]) => unknown;

/** The helper set user-authored detectors and plots both receive. */
export const HELPERS = {
  mean,
  stdev,
  median,
  quantile,
  corr,
  aggregate,
  histogram,
  ecdf,
  rowsWhere,
  groupRows,
  numCol,
  textCol,
  frameCells,
  DEFAULT_SPEC,
} as const;

export function compileFn(params: readonly string[], body: string): Fn {
  // oxlint-disable-next-line typescript/no-implied-eval -- user-authored code, run locally by design
  const fn: unknown = new Function(...params, `"use strict"; ${body}`);
  if (typeof fn !== "function") throw new Error("could not compile");
  return (...args) => {
    const out: unknown = Reflect.apply(fn, undefined, args);
    return out;
  };
}
