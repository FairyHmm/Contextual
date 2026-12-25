import { useLayoutEffect, useRef, useState } from "preact/hooks";

import type { SlotDef, SlotKey } from "../../core/findings/marks.ts";
import { markDef, marksForShape, shapeOf } from "../../core/findings/marks.ts";
import type { ChartSpec } from "../../core/findings/spec.ts";
import { columnLabel } from "../../core/results/labels.ts";
import { isNumeric } from "../../core/results/table.ts";
import { Extras } from "./chart-controls";
import { useExplorer } from "./context";
import { columnOptions } from "./fields";

// Slot controls: every slot comes from the mark declaration. Axis slots are
// labelled on the axes; the rest sit in one labelled row under the title.

export interface MenuPos {
  readonly x: number;
  readonly y: number;
}

export const slotText = (view: ChartSpec, def: SlotDef): string => {
  if (def.key === "y" && typeof view.encode.y !== "string") {
    const list = view.encode.y ?? [];
    return list.length === 0 ? "—" : list.map(columnLabel).join(", ");
  }
  const raw = view.encode[def.key];
  return typeof raw === "string" && raw !== "" ? columnLabel(raw) : "—";
};

export function SlotMenu(props: {
  def: SlotDef;
  done: () => void;
  pos?: MenuPos | undefined;
}) {
  const app = useExplorer();
  const { view, data } = app;
  const { cols } = data.table;
  const ref = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<MenuPos>(props.pos ?? { x: 24, y: 96 });
  useLayoutEffect(() => {
    if (props.pos === undefined) return;
    const el = ref.current;
    if (el === null) return;
    const stage = el.closest(".stage");
    const sw = stage?.clientWidth ?? window.innerWidth;
    const sh = stage?.clientHeight ?? window.innerHeight;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    let x = props.pos.x;
    let y = props.pos.y;
    if (x + w > sw) x = Math.max(4, props.pos.x - w);
    if (y + h > sh) y = Math.max(4, props.pos.y - h);
    x = Math.max(4, Math.min(x, Math.max(4, sw - w - 4)));
    y = Math.max(4, Math.min(y, Math.max(4, sh - h - 4)));
    setAt({ x, y });
  }, [props.pos, props.def.key]);
  const role = (c: string): "measure" | "category" =>
    isNumeric(cols[c] ?? []) ? "measure" : "category";
  const fitting = Object.keys(cols).filter(c => {
    if (c === "") return false;
    const r = role(c);
    if (props.def.key === "shade" && c !== "rows") return r === "measure";
    return props.def.roles.includes("any") || props.def.roles.includes(r);
  });
  const selected = (c: string): boolean => {
    if (props.def.key === "y" && typeof view.encode.y !== "string")
      return (view.encode.y ?? []).includes(c);
    return view.encode[props.def.key] === c;
  };
  const choose = (c: string): void => {
    if (props.def.multi === true) {
      const cur =
        typeof view.encode.y === "string"
          ? view.encode.y === ""
            ? []
            : [view.encode.y]
          : [...(view.encode.y ?? [])];
      const next = cur.includes(c) ? cur.filter(x => x !== c) : [...cur, c];
      app.setSlot(props.def.key, next);
      return;
    }
    app.setSlot(props.def.key, c);
    props.done();
  };
  return (
    <div
      ref={ref}
      class="pop slot-pop"
      style={{ left: `${at.x}px`, top: `${at.y}px` }}
    >
      {props.def.required !== true || props.def.key === "y" ? (
        <button
          type="button"
          class={slotText(view, props.def) === "—" ? "on" : ""}
          onClick={() => {
            app.setSlot(props.def.key, props.def.multi === true ? [] : "");
            props.done();
          }}
        >
          none
        </button>
      ) : null}
      {props.def.key === "shade" ? (
        <button
          type="button"
          class={selected("rows") ? "on" : ""}
          onClick={() => {
            choose("rows");
          }}
        >
          rows (count)
        </button>
      ) : null}
      {columnOptions(fitting).map(({ value: c, label }) => (
        <button
          type="button"
          key={c}
          class={selected(c) ? "on" : ""}
          onClick={() => {
            choose(c);
          }}
        >
          {label}
        </button>
      ))}
      {props.def.key === "x" || props.def.key === "y" ? (
        <Extras side={props.def.key} />
      ) : null}
    </div>
  );
}

export function SlotRow(props: {
  menu: SlotKey | "";
  toggle: (key: SlotKey, pos?: MenuPos) => void;
}) {
  const app = useExplorer();
  const { view } = app;
  const def = markDef(view.mark);
  const kinds = marksForShape(shapeOf(view));
  const onAxes = view.layout === "cartesian" || view.layout === "matrix";
  const shown = def.slots.filter(
    s => !(onAxes && (s.key === "x" || s.key === "y")),
  );
  return (
    <div class="slots">
      <label class="slot">
        draw as{" "}
        <select
          value={view.mark}
          onChange={e => {
            const next = kinds.find(d => d.kind === e.currentTarget.value);
            if (next !== undefined)
              app.updateView({ mark: next.kind, layout: next.layout });
          }}
        >
          {kinds.map(d => (
            <option key={d.kind} value={d.kind}>
              {d.title}
            </option>
          ))}
        </select>
      </label>
      {shown.map(s => (
        <button
          type="button"
          key={s.key}
          class={`slot ${props.menu === s.key ? "on" : ""}`}
          onClick={ev => {
            const rect = ev.currentTarget.getBoundingClientRect();
            const stage = ev.currentTarget
              .closest(".stage")
              ?.getBoundingClientRect();
            if (stage === undefined) {
              props.toggle(s.key);
              return;
            }
            const cx =
              ev.clientX !== 0 ? ev.clientX : rect.left + rect.width / 2;
            const cy = ev.clientY !== 0 ? ev.clientY : rect.bottom;
            props.toggle(s.key, { x: cx - stage.left, y: cy - stage.top });
          }}
        >
          <span>{s.label}</span> {slotText(view, s)} ▾
        </button>
      ))}
    </div>
  );
}
