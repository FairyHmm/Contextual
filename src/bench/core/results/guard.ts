// Tiny runtime guards shared by the bench store, pages and explorer.
// Pure and dependency-free so Node (the discovery command) can import it.

export const isRecord = (x: unknown): x is Record<string, unknown> =>
  typeof x === "object" && x !== null;

/** A readable message from a thrown value (errors or arbitrary throws). */
export const messageOf = (e: unknown): string =>
  e instanceof Error ? e.message : String(e);
