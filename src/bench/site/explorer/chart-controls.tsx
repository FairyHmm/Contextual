import type { ChartSpec } from "../../core/findings/spec.ts";
import { type Filter, rowsWhere } from "../../core/stats/query.ts";
import { STATS } from "../../core/stats/stats.ts";
import { setCompare, setGroup, setStat, toggleSummarise } from "./chart-steps";
import { useExplorer, type Explorer } from "./context";
import { columnOptions } from "./fields";

const Btn = (props: { on: boolean; label: string; run: () => void }) => (
  <button type="button" class={props.on ? "on" : ""} onClick={props.run}>
    {props.label}
  </button>
);

/** Values of N beside the legend, toggled like series. */
export function NToggles() {
  const app = useExplorer();
  const { view, data } = app;
  const col = data.table.cols["n"];
  if (col === undefined) return null;
  const all = [...new Set(col.map(Number).filter(Number.isFinite))].sort(
    (a, b) => a - b,
  );
  if (all.length === 0) return null;
  const keep = view.steps.keep ?? [];
  const active = new Set(rowsWhere(data.table, keep).map(i => Number(col[i])));
  const toggle = (n: number): void => {
    const next = new Set(active);
    if (next.has(n)) next.delete(n);
    else next.add(n);
    if (next.size === 0) for (const v of all) next.add(v);
    const others = keep.filter(
      f =>
        !(
          f.col === "n" &&
          (f.op === "=" || f.op === "in" || f.op === "top" || f.op === "common")
        ),
    );
    const chosen = all.filter(v => next.has(v));
    const nKeep: Filter[] =
      chosen.length === 0 || chosen.length === all.length
        ? []
        : [
            {
              col: "n",
              op: chosen.length === 1 ? "=" : "in",
              value: chosen.join(","),
            },
          ];
    app.updateView({ steps: { ...view.steps, keep: [...others, ...nKeep] } });
  };
  return (
    <div class="n-row" aria-label="N values">
      {all.map(n => (
        <button
          type="button"
          key={n}
          class={active.has(n) ? "on" : ""}
          onClick={() => {
            toggle(n);
          }}
        >
          {n}
        </button>
      ))}
    </div>
  );
}

function YControls(props: {
  app: Explorer;
  view: ChartSpec;
  names: string[];
  baseline: string;
}) {
  const { app, view, baseline } = props;
  const compare = view.steps.compare;
  const pick = (): string =>
    baseline !== ""
      ? baseline
      : props.names.includes("html/translate")
        ? "html/translate"
        : (props.names[0] ?? "");
  const stat = view.steps.summarise?.stat;
  return (
    <>
      <Btn
        on={view.steps.summarise !== undefined}
        label="summarise"
        run={() => {
          toggleSummarise(app, view);
        }}
      />
      {view.steps.summarise === undefined
        ? null
        : STATS.map(a => (
            <Btn
              key={a}
              on={stat === a}
              label={a}
              run={() => {
                setStat(app, view, a);
              }}
            />
          ))}
      <hr />
      <Btn
        on={compare === "none"}
        label="as is"
        run={() => {
          setCompare(app, view, "none");
        }}
      />
      <Btn
        on={compare === "ratio"}
        label="ratio to …"
        run={() => {
          setCompare(app, view, "ratio", pick());
        }}
      />
      <Btn
        on={compare === "slope"}
        label="slope"
        run={() => {
          setCompare(app, view, "slope");
        }}
      />
      {compare !== "ratio" ? null : (
        <select
          value={baseline}
          onChange={ev => {
            setCompare(app, view, "ratio", ev.currentTarget.value);
          }}
        >
          {props.names.map(n => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      )}
    </>
  );
}

/** What else belongs to an axis: scale, compare, and on y how rows combine. */
export function Extras(props: { side: "x" | "y" }) {
  const app = useExplorer();
  const { view, data } = app;
  const names = [
    ...new Set(
      (data.table.cols["name"] ?? []).map(String).filter(s => s !== ""),
    ),
  ].sort();
  const columns = Object.keys(data.table.cols).filter(c => c !== "");
  return (
    <>
      <hr />
      <select
        value={view.steps.group ?? ""}
        title="group rows"
        onChange={ev => {
          setGroup(app, view, ev.currentTarget.value);
        }}
      >
        <option value="">group: none</option>
        {columnOptions(columns).map(o => (
          <option key={o.value} value={o.value}>
            group: {o.label}
          </option>
        ))}
      </select>
      <Btn
        on={view.logX}
        label="log x"
        run={() => {
          app.updateView({ logX: !view.logX });
        }}
      />
      <Btn
        on={view.logY}
        label="log y"
        run={() => {
          app.updateView({ logY: !view.logY });
        }}
      />
      {props.side !== "y" ? null : (
        <YControls
          app={app}
          view={view}
          names={names}
          baseline={view.steps.baseline ?? ""}
        />
      )}
    </>
  );
}
