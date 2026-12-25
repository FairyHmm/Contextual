import {
  type Method,
  type Supports,
  supportsOf,
} from "../../../render/utils/types.ts";

// One runnable method and what the filters, selection and runner need to know
// about it.

export interface Entry {
  variant: string;
  method: string;
  /** "variant/method", as printed in tables and file names. */
  name: string;
  /** Param values this method needs; empty = no constraint. */
  requires: Supports;
  /** The variant's measured default (runner entries only). */
  def?: boolean;
}

/** A variant's registry entry: its default method and implemented methods. */
export interface MethodRegistry {
  readonly default?: string;
  readonly methods: Readonly<Record<string, Method>>;
}

/** Every implemented method in a render registry, as flat entries. */
export function entriesOf(
  implementations: Readonly<Record<string, MethodRegistry | undefined>>,
): Entry[] {
  return Object.entries(implementations).flatMap(([variant, def]) =>
    def === undefined
      ? []
      : Object.entries(def.methods).map(([method, entry]) => ({
          variant,
          method,
          name: `${variant}/${method}`,
          def: method === def.default,
          requires: supportsOf(entry) ?? {},
        })),
  );
}

/** Why methods were dropped in a sweep: one reason per param. */
export interface Drop {
  param: string;
  value: string;
  names: string[];
}

/** Parses a comma-separated method/name list (`--method`, `--n`). */
export const list = (s: string | undefined): string[] =>
  (s ?? "")
    .split(",")
    .map(item => item.trim())
    .filter(item => item !== "");
