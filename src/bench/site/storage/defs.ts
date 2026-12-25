import {
  type CustomDefs,
  EMPTY_DEFS,
  parseDefs,
} from "../../core/findings/definitions.ts";

// Persistence for explorer user definitions: stored as one JSON blob in
// localStorage; validation lives in core/findings/definitions.ts.

const CUSTOM_KEY = "contextual-explore:custom";

export function loadDefs(
  storage: Pick<Storage, "getItem"> = localStorage,
): CustomDefs {
  const raw = storage.getItem(CUSTOM_KEY);
  return raw === null ? EMPTY_DEFS : parseDefs(raw);
}

export function saveDefs(
  defs: CustomDefs,
  storage: Pick<Storage, "setItem"> = localStorage,
): void {
  storage.setItem(CUSTOM_KEY, JSON.stringify(defs));
}
