// Typed URL query value parsing shared by the run protocol and bench protocol.

export const isOf = <T extends string>(
  value: string | null,
  values: readonly T[],
): value is T =>
  value !== null && (values as readonly string[]).includes(value);

/** Throws a message that names the bad value and what was expected. */
export function bad(name: string, value: string, expect: string): never {
  throw new Error(`bad ${name} "${value}"; expected ${expect}`);
}

/** A present integer param, or `fallback` when absent; throws when malformed. */
export function intParam(
  raw: string | null,
  name: string,
  fallback: number,
  expect: string,
  ok: (n: number) => boolean,
): number {
  if (raw === null) return fallback;
  const n = Number(raw);
  if (!ok(n)) bad(name, raw, expect);
  return n;
}

/** A present enum param: the value if known, else throws; absent → fallback. */
export function enumParam<T extends string>(
  raw: string | null,
  name: string,
  values: readonly T[],
  fallback: T,
): T {
  if (raw === null) return fallback;
  return isOf(raw, values) ? raw : bad(name, raw, values.join("|"));
}
