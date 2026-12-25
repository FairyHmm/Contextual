import { useState } from "preact/hooks";

import type { Entry } from "../../core/methods/entries.ts";
import { MAIN_FAMILIES } from "./model";

// Which methods the next run measures. One row per family: the box turns the
// family on or off, the arrow opens its methods, and any number of them can be
// ticked (say html/translate against html/transform).

export interface CompareProps {
  /** For each family, the method that stands for it under these conditions. */
  picks: ReadonlyMap<string, Entry>;
  /** Every method that works under these conditions. */
  methods: readonly Entry[];
  chosen: readonly string[];
  disabled: boolean;
  onChosen: (names: string[]) => void;
}

interface FamilyProps extends CompareProps {
  family: string;
}

function Family(props: FamilyProps) {
  const [open, setOpen] = useState(false);
  const mine = props.methods.filter(m => m.variant === props.family);
  const on = mine.filter(m => props.chosen.includes(m.name));
  const others = props.chosen.filter(n => !mine.some(m => m.name === n));
  const set = (names: readonly string[]): void => {
    props.onChosen([...others, ...names]);
  };
  const stand = props.picks.get(props.family);
  return (
    <div class={on.length > 0 ? "family on" : "family"}>
      <div class="head">
        <label>
          <input
            type="checkbox"
            checked={on.length > 0}
            onChange={() => {
              set(on.length > 0 || stand === undefined ? [] : [stand.name]);
            }}
          />{" "}
          {props.family}
        </label>
        <button
          type="button"
          class="pick"
          aria-expanded={open}
          title={`choose ${props.family} methods`}
          onClick={() => {
            setOpen(!open);
          }}
        >
          {on.length === 0 ? "choose" : on.map(m => m.method).join(", ")}{" "}
          {open ? "▾" : "▸"}
        </button>
      </div>
      {open ? (
        <div class="chips">
          {mine.map(m => {
            const ticked = on.includes(m);
            const names = on.map(x => x.name);
            return (
              <button
                key={m.name}
                type="button"
                class={ticked ? "chip on" : "chip"}
                aria-pressed={ticked}
                onClick={() => {
                  set(
                    ticked
                      ? names.filter(n => n !== m.name)
                      : [...names, m.name],
                  );
                }}
              >
                {m.method}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

export function Compare(props: CompareProps) {
  const families = [...props.picks.keys()];
  const row = (f: string) => <Family key={f} {...props} family={f} />;
  return (
    <fieldset disabled={props.disabled}>
      <h3>Compare</h3>
      {families.filter(f => MAIN_FAMILIES.includes(f)).map(row)}
      <details>
        <summary>more families</summary>
        {families.filter(f => !MAIN_FAMILIES.includes(f)).map(row)}
      </details>
    </fieldset>
  );
}
