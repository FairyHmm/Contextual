import { useMemo, useState } from "preact/hooks";

import { stageQuery } from "../../../app/stage-url";
import type { Entry } from "../../core/methods/entries.ts";
import { gateEntries, runnerEntries } from "../../core/methods/gating";
import {
  type Conditions,
  DEFAULT_CONDITIONS,
  conditionsQuery,
} from "./conditions";
import { chosenEntries, familyPicks, startPicks } from "./model";

// What is on the stage and what a run would measure: the conditions, the
// ticked methods (remembered per motion and glyph setting, which offer
// different ones) and the preview.

export interface Scene {
  readonly motion: string;
  readonly n: number;
  readonly conditions: Conditions;
  readonly query: string;
  readonly methods: readonly Entry[];
  readonly picks: ReadonlyMap<string, Entry>;
  readonly chosen: Entry[];
  /** The method on the stage. */
  readonly shown: string;
  readonly previewUrl: string;
  readonly setMotion: (motion: string) => void;
  readonly setN: (n: number) => void;
  readonly setConditions: (c: Conditions) => void;
  readonly setPreview: (name: string) => void;
  readonly setChosen: (names: string[]) => void;
}

export function useScene(): Scene {
  const [motion, setMotion] = useState("line");
  const [n, setN] = useState(1000);
  const [conditions, setConditions] = useState<Conditions>(DEFAULT_CONDITIONS);
  // "" = show the first compared method; reset when what is drawn changes
  const [preview, setPreview] = useState("");
  const [ticks, setTicks] = useState<Record<string, string[]>>({});
  const all = useMemo(() => runnerEntries(), []);

  const query = conditionsQuery(conditions, "");
  const methods = gateEntries(all, motion, query).kept;
  const key = `${motion}|${conditions.glyph}`;
  const picked = ticks[key] ?? startPicks(all, motion, query);
  const chosen = chosenEntries(all, motion, query, picked);
  const stage =
    methods.find(m => m.name === preview) ?? chosen[0] ?? methods[0];
  const search = stageQuery(
    {
      variant: stage?.variant ?? "2d",
      method: stage?.method ?? "sprite",
      n,
      motion,
    },
    new URLSearchParams(query),
  );

  return {
    motion,
    n,
    conditions,
    query,
    methods,
    picks: familyPicks(all, motion, query),
    chosen,
    shown: stage?.name ?? "",
    previewUrl: `/?${search.toString()}`,
    setMotion: m => {
      setMotion(m);
      setPreview("");
    },
    setN,
    setConditions: c => {
      if (c.glyph !== conditions.glyph) setPreview("");
      setConditions(c);
    },
    setPreview,
    setChosen: names => {
      setTicks(t => ({ ...t, [key]: names }));
    },
  };
}
