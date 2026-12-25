import { useState } from "preact/hooks";

import "./Sessions.css";

import { sessionName } from "../../core/results/labels.ts";
import { useExplorer } from "./context";

// The session list: one-click sources, open any folder tree of sessions,
// search, tick runs. Rows read "line · frames · 19 Nov 06:34" instead of the
// raw folder name.

const SHOWN = 6;

const frames = (n: number): string =>
  n >= 1000 ? `${Math.round(n / 1000)}k frames` : `${n} frames`;

export function Sessions() {
  const app = useExplorer();
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const shown = app.sessions.filter(
    s => q === "" || s.label.toLowerCase().includes(q),
  );
  const shownIds = shown.map(s => s.id);
  const toggle = (ids: readonly string[], on: boolean): void => {
    const rest = app.selected.filter(id => !ids.includes(id));
    app.select(on ? [...rest, ...ids] : rest);
  };
  const left = app.sources.filter(s => !app.sessions.some(x => x.id === s.id));
  const browser = left.filter(s => s.kind === "browser");
  const disk = left.filter(s => s.kind === "disk");
  const working = app.busy !== "";
  const sourceRow = (s: (typeof left)[number]) => (
    <div key={s.id} class="source">
      <span title={s.title}>
        {s.title}
        <span class="muted"> {s.detail}</span>
      </span>
      <button
        type="button"
        disabled={working}
        onClick={() => {
          app.loadSources([s]);
        }}
      >
        load
      </button>
    </div>
  );
  const allShown =
    shownIds.length > 0 && shownIds.every(id => app.selected.includes(id));
  return (
    <section class="sessions">
      <label class="open">
        Open folder…
        <input
          type="file"
          multiple
          // @ts-expect-error: webkitdirectory is a de-facto standard missing from the DOM typings
          webkitdirectory
          onChange={ev => {
            const f = ev.currentTarget.files;
            if (f !== null) app.loadFolder(f);
          }}
        />
      </label>
      {app.busy === "" ? null : <p class="muted">{app.busy}</p>}
      {left.length === 0 ? null : (
        <div class="sources">
          {browser.length === 0 ? null : (
            <>
              <h4>Measured in this browser</h4>
              {browser.map(sourceRow)}
            </>
          )}
          {disk.length === 0 ? null : (
            <>
              <h4>On this machine</h4>
              <button
                type="button"
                class="primary wide"
                disabled={working}
                onClick={() => {
                  app.loadSources(disk);
                }}
              >
                Load all {disk.length} from disk
              </button>
              {disk.slice(0, SHOWN).map(sourceRow)}
              {disk.length > SHOWN ? (
                <p class="muted">…and {disk.length - SHOWN} more (Load all)</p>
              ) : null}
            </>
          )}
        </div>
      )}
      {app.sessions.length === 0 ? (
        <p class="muted">
          Pick a folder of bench logs: one session or any tree of them. You can
          open more than one; they add up. Nothing is uploaded.
        </p>
      ) : (
        <>
          <input
            type="search"
            class="search"
            placeholder="search sessions"
            value={query}
            onInput={ev => {
              setQuery(ev.currentTarget.value);
            }}
          />
          <div class="tree">
            {shown.map(s => {
              const n = sessionName(s.label);
              return (
                <label key={s.id} class="session" title={s.id}>
                  <input
                    type="checkbox"
                    checked={app.selected.includes(s.id)}
                    onChange={ev => {
                      toggle([s.id], ev.currentTarget.checked);
                    }}
                  />
                  <span>
                    {n.title}
                    <span class="muted">
                      {n.note === "" ? "" : ` · ${n.note}`} · {n.when} ·{" "}
                      {frames(s.frames.n)}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
          <p class="muted">
            {app.selected.length} of {app.sessions.length} selected
            {shownIds.length === 0 || allShown ? null : (
              <button
                type="button"
                class="link"
                onClick={() => {
                  toggle(shownIds, true);
                }}
              >
                select all shown
              </button>
            )}
            {app.selected.length > 0 ? (
              <button
                type="button"
                class="link"
                onClick={() => {
                  app.select([]);
                }}
              >
                clear
              </button>
            ) : null}
          </p>
        </>
      )}
    </section>
  );
}
