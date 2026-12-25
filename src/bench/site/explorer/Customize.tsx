import { useState } from "preact/hooks";

import { removeColumn, saveColumn } from "../../core/findings/columns.ts";
import {
  type CodeDef,
  type ColumnDef,
} from "../../core/findings/definitions.ts";
import { removeDetector, saveDetector } from "../../core/findings/discover.ts";
import { messageOf } from "../../core/results/guard.ts";
import { removePlot, savePlot } from "../charts/plot.ts";
import { useExplorer } from "./context";

import "./Customize.css";
import { Seg, Select } from "./fields";
import {
  CUSTOM_KINDS,
  CUSTOM_TABLES,
  CUSTOM_TEMPLATES,
  type CustomKind,
} from "./starters";
import { Transfer } from "./Transfer";

export function Customize() {
  const app = useExplorer();
  const { defs } = app;
  const [kind, setKind] = useState<CustomKind>("columns");
  const [table, setTable] = useState<ColumnDef["table"]>("frames");
  const [name, setName] = useState("");
  const [code, setCode] = useState(CUSTOM_TEMPLATES.columns);
  const [error, setError] = useState("");
  const changeKind = (next: CustomKind): void => {
    setKind(next);
    setName("");
    setCode(CUSTOM_TEMPLATES[next]);
    setError("");
  };
  const reset = (): void => {
    setName("");
    setCode(CUSTOM_TEMPLATES[kind]);
    setError("");
  };
  const save = (): void => {
    const id = name.trim();
    if (id === "") {
      setError("give it a name first");
      return;
    }
    if (code.trim() === "") {
      setError(kind === "columns" ? "a column needs an expression" : "empty");
      return;
    }
    try {
      app.updateDefs(
        kind === "columns"
          ? saveColumn(defs, table, id, code)
          : kind === "detectors"
            ? saveDetector(defs, id, code)
            : savePlot(defs, id, code),
      );
      setError("");
    } catch (e) {
      setError(messageOf(e));
    }
  };
  const editColumn = (c: ColumnDef): void => {
    setTable(c.table);
    setName(c.name);
    setCode(c.expr);
    setError("");
  };
  const editCode = (d: CodeDef): void => {
    setName(d.id);
    setCode(d.code);
    setError("");
  };
  const remove = (id: string): void => {
    if (kind === "columns") return;
    if (kind === "plots" && app.plotId === id) app.togglePlot(id);
    app.updateDefs(
      kind === "detectors" ? removeDetector(defs, id) : removePlot(defs, id),
    );
  };
  const codeDefs = kind === "detectors" ? defs.detectors : defs.plots;
  return (
    <div class="customize">
      <p class="muted">
        Add what the built-ins miss. All of this runs in your browser and is
        kept there; export it to share.
      </p>
      <Seg value={kind} options={CUSTOM_KINDS} onChange={changeKind} />
      <details class="code" open>
        <summary>{kind}</summary>
        {kind === "columns" ? (
          <>
            <p class="note">
              one JS expression over a row <code>r</code>, e.g.{" "}
              <code>r.interval - r.js</code>
            </p>
            {defs.columns.map(c => (
              <div key={c.id} class="row">
                <code>
                  {c.table}.{c.name} = {c.expr}
                </code>
                <button type="button" onClick={editColumn.bind(null, c)}>
                  edit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    app.updateDefs(removeColumn(defs, c.id));
                  }}
                >
                  delete
                </button>
              </div>
            ))}
          </>
        ) : (
          <>
            {codeDefs.map(d => (
              <div key={d.id} class="row">
                <button type="button" onClick={editCode.bind(null, d)}>
                  {d.id}
                </button>
                {kind === "plots" ? (
                  <button
                    type="button"
                    disabled={app.plotId === d.id}
                    onClick={app.togglePlot.bind(null, d.id)}
                  >
                    {app.plotId === d.id ? "in use" : "use for chart"}
                  </button>
                ) : null}
                <button type="button" onClick={remove.bind(null, d.id)}>
                  delete
                </button>
              </div>
            ))}
          </>
        )}
        <div class="row">
          {kind === "columns" ? (
            <Select value={table} options={CUSTOM_TABLES} onChange={setTable} />
          ) : null}
          <input
            type="text"
            placeholder="name"
            value={name}
            onInput={ev => {
              setName(ev.currentTarget.value);
            }}
          />
        </div>
        {kind === "columns" ? (
          <input
            type="text"
            placeholder="expression"
            value={code}
            onInput={ev => {
              setCode(ev.currentTarget.value);
            }}
          />
        ) : (
          <textarea
            rows={8}
            spellcheck={false}
            value={code}
            onInput={ev => {
              setCode(ev.currentTarget.value);
            }}
          />
        )}
        <div class="row">
          <button type="button" onClick={save}>
            save
          </button>
          <button type="button" onClick={reset}>
            new from template
          </button>
        </div>
        {error === "" ? null : <p class="err">{error}</p>}
      </details>
      <Transfer />
    </div>
  );
}
