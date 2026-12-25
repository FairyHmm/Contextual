import { MOTIONS } from "../../../app/params";
import type { Entry } from "../../core/methods/entries.ts";
import {
  CONDITION_CHOICES,
  type ConditionChoice,
  type Conditions,
} from "./conditions";
import { N_STEPS } from "./model";

// The right-hand panel: what is on the stage, and under which conditions.

export interface ControlsProps {
  methods: readonly Entry[];
  preview: string;
  motion: string;
  n: number;
  conditions: Conditions;
  disabled: boolean;
  onPreview: (name: string) => void;
  onMotion: (motion: string) => void;
  onN: (n: number) => void;
  onConditions: (c: Conditions) => void;
}

const UP_FRONT = new Set<keyof Conditions>(["glyph", "style"]);

export function Controls(props: ControlsProps) {
  const choice = (c: ConditionChoice) => (
    <label key={c.key} class="field">
      <span>{c.label}</span>
      <select
        value={props.conditions[c.key]}
        onChange={ev => {
          props.onConditions({
            ...props.conditions,
            [c.key]: ev.currentTarget.value,
          });
        }}
      >
        {c.options.map(([v, label]) => (
          <option key={v} value={v}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <fieldset disabled={props.disabled}>
      <label class="field">
        <span>Preview</span>
        <select
          id="preview"
          value={props.preview}
          onChange={ev => {
            props.onPreview(ev.currentTarget.value);
          }}
        >
          {props.methods.map(m => (
            <option key={m.name} value={m.name}>
              {m.name}
            </option>
          ))}
        </select>
      </label>
      <label class="field">
        <span>Motion</span>
        <select
          id="motion"
          value={props.motion}
          onChange={ev => {
            props.onMotion(ev.currentTarget.value);
          }}
        >
          {MOTIONS.map(m => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </label>
      <label class="field">
        <span>Objects</span>
        <input
          id="n"
          type="range"
          min={0}
          max={N_STEPS.length - 1}
          value={Math.max(0, N_STEPS.indexOf(props.n))}
          onInput={ev => {
            const n = N_STEPS[Number(ev.currentTarget.value)];
            if (n !== undefined) props.onN(n);
          }}
        />
        <b class="n">{props.n.toLocaleString()}</b>
      </label>
      {CONDITION_CHOICES.filter(c => UP_FRONT.has(c.key)).map(choice)}
      <details>
        <summary>more conditions</summary>
        {CONDITION_CHOICES.filter(c => !UP_FRONT.has(c.key)).map(choice)}
      </details>
    </fieldset>
  );
}
