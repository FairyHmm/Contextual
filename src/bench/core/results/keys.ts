// Stable identities for stored bench sessions: one localStorage key per id,
// shared by the page stores and the suite's graphs handoff.

export const KEY_PREFIX = "contextual-bench:";

/** The localStorage key for a session id. */
export const sessionKey = (id: string): string => `${KEY_PREFIX}${id}`;

/** A fresh session id: time-ordered, collision-resistant enough for one tab. */
export const newSessionId = (): string =>
  `${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
