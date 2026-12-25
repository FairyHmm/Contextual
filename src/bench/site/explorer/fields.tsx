import { groupedColumns } from "../../core/results/labels.ts";

import "./fields.css";

// Small controls for the explorer page.

export interface SelectOption<T extends string> {
  readonly value: T;
  readonly label: string;
  /** Options with the same group are rendered inside one optgroup. */
  readonly group?: string;
}

/** Column picker options, grouped by kind; an optional first blank choice. */
export function columnOptions(
  columns: readonly string[],
  blank: string | null = null,
): SelectOption<string>[] {
  const out: SelectOption<string>[] =
    blank === null ? [] : [{ value: "", label: blank }];
  for (const g of groupedColumns(columns)) {
    for (const item of g.items) {
      out.push({ value: item.name, label: item.label, group: g.label });
    }
  }
  return out;
}

interface SelectProps<T extends string> {
  value: T;
  options: readonly SelectOption<T>[];
  onChange: (value: T) => void;
}

/** A typed drop-down; options carry their own value type. */
export function Select<T extends string>(props: SelectProps<T>) {
  const groups = new Map<string | undefined, SelectOption<T>[]>();
  for (const option of props.options) {
    const list = groups.get(option.group) ?? [];
    list.push(option);
    groups.set(option.group, list);
  }
  const render = (o: SelectOption<T>) => (
    <option key={o.value} value={o.value}>
      {o.label}
    </option>
  );
  return (
    <select
      value={props.value}
      onChange={ev => {
        const hit = props.options.find(o => o.value === ev.currentTarget.value);
        if (hit !== undefined) props.onChange(hit.value);
      }}
    >
      {[...groups].map(([label, options]) =>
        label === undefined ? (
          options.map(render)
        ) : (
          <optgroup key={label} label={label}>
            {options.map(render)}
          </optgroup>
        ),
      )}
    </select>
  );
}

export interface SegOption<T extends string> {
  readonly value: T;
  readonly label: string;
  readonly hint: string;
}

interface SegProps<T extends string> {
  value: T;
  options: readonly SegOption<T>[];
  onChange: (value: T) => void;
}

/** A row of mutually exclusive buttons; the hint shows on hover. */
export function Seg<T extends string>(props: SegProps<T>) {
  return (
    <div class="seg">
      {props.options.map(o => (
        <button
          key={o.value}
          type="button"
          class={o.value === props.value ? "on" : ""}
          title={o.hint}
          onClick={() => {
            props.onChange(o.value);
          }}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
