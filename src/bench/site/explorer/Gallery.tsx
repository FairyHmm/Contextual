import "./Gallery.css";
import { useEffect, useMemo, useState } from "preact/hooks";

import { candidatesOf } from "../../core/findings/candidates.ts";
import { FORMS } from "../../core/findings/forms.ts";
import {
  formAvailable,
  type ChartPreset,
  specForPreset,
  tableForSpec,
} from "../../core/findings/preset.ts";
import type { ChartSpec } from "../../core/findings/spec.ts";
import { type Suggestion, suggestionKey } from "../../core/findings/types.ts";
import { rankCandidates } from "../charts/rank.ts";
import { joinSessions } from "../charts/series.ts";
import { thin } from "../drawing/preview.ts";
import { hasThumb, thumbFor, thumbImage } from "../drawing/thumbnail.ts";
import { type Card, type PreviewEnv, cardsFor, worthShowing } from "./cards";
import { useExplorer } from "./context";

// The one chart picker: findings with evidence sentences and the question
// presets, all in one flat grid. Every card previews through the shared
// plan/option path and caches thumbnails so reopening is instantaneous.

export function Gallery(props: {
  onForm: (f: ChartPreset) => void;
  onFinding: (s: Suggestion) => void;
  onSpec?: (spec: ChartSpec) => void;
  inline?: boolean;
}) {
  const app = useExplorer();
  const { chosen, withCols } = app.data;
  const cards = useMemo<Card[]>(() => {
    const env: PreviewEnv = { sessions: withCols, defs: app.defs };
    const found = cardsFor(
      app.found?.suggestions ?? [],
      suggestionKey,
      s => s.spec,
      env,
      s => ({
        title: s.reason,
        note: true,
        kind: s.kind,
        score: s.score,
        detector: true,
        select: () => {
          props.onFinding(s);
        },
        open: (spec, title) => {
          props.onFinding({
            ...s,
            spec,
            ...(title === undefined ? {} : { reason: title }),
          });
        },
      }),
    );
    const ids = chosen.map(s => s.id);
    const joined = (kind: "cells" | "frames") => {
      const small = chosen.map(s => ({ ...s, [kind]: thin(s[kind]) }));
      return joinSessions(small, kind);
    };
    const tables = { cells: joined("cells"), frames: joined("frames") };
    const forms = FORMS.filter(f => {
      const spec = specForPreset(f, ids);
      const table = tableForSpec(spec, chosen);
      return formAvailable(f, tables[table], chosen);
    });
    const views = cardsFor(
      forms,
      f => f.id,
      f => specForPreset(f, ids),
      { ...env, sessions: chosen },
      f => ({
        title: f.title,
        note: false,
        kind: "form",
        score: 0,
        select: () => {
          props.onForm(f);
        },
        open: () => {
          props.onForm(f);
        },
      }),
    );
    const ranked = rankCandidates(chosen, candidatesOf(chosen));
    const variety = cardsFor(
      ranked,
      c => c.mark,
      c => c.spec,
      { ...env, sessions: chosen },
      c => ({
        title: c.spec.title,
        note: false,
        kind: "candidate",
        score: 0,
        select: () => {
          if (props.onSpec !== undefined) props.onSpec(c.spec);
          else
            props.onFinding({
              kind: "candidate",
              score: 0,
              reason: c.spec.title,
              spec: c.spec,
            });
        },
        open: spec => {
          if (props.onSpec !== undefined) props.onSpec(spec);
          else
            props.onFinding({
              kind: "candidate",
              score: 0,
              reason: spec.title,
              spec,
            });
        },
      }),
    );
    return worthShowing([...found, ...views, ...variety], env);
  }, [app.found, app.defs, chosen, withCols]);
  const [, setVersion] = useState(0);
  useEffect(() => {
    const queue = cards.filter(card => !hasThumb(card.thumbKey));
    if (queue.length === 0) return undefined;
    let alive = true;
    let frame = 0;
    let i = 0;
    const step = (): void => {
      if (!alive) return;
      const card = queue[i];
      if (card === undefined) return;
      i++;
      thumbFor(card.thumbKey, card.option);
      setVersion(v => v + 1);
      if (i < queue.length) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => {
      alive = false;
      cancelAnimationFrame(frame);
    };
  }, [cards]);
  return (
    <div class={props.inline === true ? "gallery inline" : "gallery"}>
      {cards.map(c => {
        const src = thumbImage(c.thumbKey);
        return (
          <button
            type="button"
            key={c.key}
            class="card"
            data-key={c.key}
            data-kind={c.kind}
            data-detector={c.detector === true ? "1" : "0"}
            data-spec={JSON.stringify(c.spec)}
            onClick={() => {
              c.select();
            }}
          >
            {src === undefined ? (
              <div class="thumb" />
            ) : (
              <img class="thumb" src={src} alt="" />
            )}
            {c.note ? <span class="reason">{c.title}</span> : <b>{c.title}</b>}
          </button>
        );
      })}
    </div>
  );
}
