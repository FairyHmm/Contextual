import "./Explorer.css";
import { useState } from "preact/hooks";

import { ChartStage } from "./ChartStage";
import { ExplorerContext } from "./context";
import { Customize } from "./Customize";
import { Gallery } from "./Gallery";
import { Sessions } from "./Sessions";
import { useExplorerState } from "./useExplorer";

// The explorer page. The chart takes the centre and is its own control; the
// session list and the custom definitions drawer open from the header on
// demand. Everything runs in this page; nothing is uploaded.

function emptyState(loaded: boolean) {
  return (
    <div class="empty">
      <h2>{loaded ? "Pick something to chart" : "Open some bench logs"}</h2>
      <p>
        {loaded
          ? "Tick a session in “Choose runs”."
          : "Use “Choose runs” in the header: one session or the whole logs folder."}
      </p>
    </div>
  );
}

export function Explorer() {
  const app = useExplorerState();
  const { selected, sessions, data, drawer, busy } = app;
  const [runs, setRuns] = useState(false);
  const [landing, setLanding] = useState(true);
  return (
    <ExplorerContext.Provider value={app}>
      <div class="app">
        <header>
          <h1>Bench explorer</h1>
          <button
            type="button"
            class={runs ? "tab on" : "tab"}
            onClick={() => {
              setRuns(!runs);
            }}
          >
            {selected.length === 0
              ? "Choose runs"
              : `${selected.length} run(s)`}{" "}
            ▾
          </button>
          {!landing && selected.length > 0 ? (
            <button
              type="button"
              class="tab"
              onClick={() => {
                setLanding(true);
              }}
            >
              all charts
            </button>
          ) : null}
          <span class="grow" />
          <a href="/">Run a benchmark</a>
          <button
            type="button"
            class={drawer === "custom" ? "tab on" : "tab"}
            onClick={() => {
              app.toggleDrawer("custom");
            }}
          >
            Customize
          </button>
        </header>
        <div class="body">
          {runs || selected.length === 0 ? (
            <aside class="left">
              <Sessions />
            </aside>
          ) : null}
          <main>
            {selected.length === 0 ? (
              busy !== "" ? (
                <div class="empty">
                  <h2>{busy}</h2>
                </div>
              ) : (
                emptyState(sessions.length > 0)
              )
            ) : landing ? (
              <Gallery
                inline
                onForm={f => {
                  app.applyForm(f);
                  setLanding(false);
                }}
                onFinding={s => {
                  app.applyView(s.spec, false);
                  setLanding(false);
                }}
                onSpec={spec => {
                  app.applyView(spec, false);
                  setLanding(false);
                }}
              />
            ) : (
              <>
                {"error" in data.result ? (
                  <p class="err">{data.result.error}</p>
                ) : null}
                <ChartStage />
              </>
            )}
          </main>
          {drawer === "custom" ? (
            <aside class="right">
              <Customize />
            </aside>
          ) : null}
        </div>
      </div>
    </ExplorerContext.Provider>
  );
}
