import { useRef, useState } from "preact/hooks";

import "./lab.css";

import { loadSession } from "../storage/store";
import { Compare } from "./Compare";
import { Controls } from "./Controls";
import { type ResultRow, resultRows } from "./model";
import { Results } from "./Results";
import { DEFAULT_SETTINGS, type RunSettings, startRun } from "./run";
import { Settings as SettingsPanel } from "./Settings";
import { STAGE_W, Stage } from "./Stage";
import { useScene } from "./useScene";

// The front page: see the scene under the chosen conditions, press Start, and
// the ticked methods are measured under exactly those conditions, in the same
// view. Stop keeps what was measured; Analyse opens it in the explorer.

type Settings = Omit<RunSettings, "motion" | "query" | "n">;

export function Lab() {
  const scene = useScene();
  const { motion, n, query, chosen } = scene;
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState("");
  const [rows, setRows] = useState<readonly ResultRow[]>([]);
  const [session, setSession] = useState<string | null>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const abort = useRef<AbortController | null>(null);

  const report = (id: string, line: string): void => {
    setSession(id);
    setStatus(line);
    setRows(resultRows(loadSession(id)?.results ?? []));
  };
  const start = async (): Promise<void> => {
    const frame = frameRef.current;
    if (frame === null || chosen.length === 0) return;
    const controller = new AbortController();
    abort.current = controller;
    setRunning(true);
    setRows([]);
    try {
      const { sessionId, stopped } = await startRun(
        { ...settings, motion, query, n },
        chosen,
        frame,
        controller.signal,
        report,
      );
      const kept = loadSession(sessionId)?.results.length ?? 0;
      report(sessionId, stopped ? `Stopped: ${kept} run(s) kept.` : "Done.");
    } catch (error) {
      setStatus(String(error));
    } finally {
      setRunning(false);
    }
  };
  const tooNarrow = running && window.innerWidth < STAGE_W;

  return (
    <div class={running ? "lab measuring" : "lab"}>
      <main>
        <Stage
          frameRef={frameRef}
          previewUrl={scene.previewUrl}
          measuring={running}
        />
        {tooNarrow ? (
          <p class="warn">
            This window is narrower than the 1280 px stage, so part of it is off
            screen and these timings may be flattering. Widen the window.
          </p>
        ) : null}
        <Results
          rows={rows}
          session={session}
          status={status}
          running={running}
        />
      </main>
      <aside>
        <Controls
          methods={scene.methods}
          preview={scene.shown}
          motion={motion}
          n={n}
          conditions={scene.conditions}
          disabled={running}
          onPreview={scene.setPreview}
          onMotion={scene.setMotion}
          onN={scene.setN}
          onConditions={scene.setConditions}
        />
        <Compare
          picks={scene.picks}
          methods={scene.methods}
          chosen={chosen.map(c => c.name)}
          disabled={running}
          onChosen={scene.setChosen}
        />
        <SettingsPanel
          settings={settings}
          disabled={running}
          onSettings={patch => {
            setSettings(s => ({ ...s, ...patch }));
          }}
        />
        {running ? (
          <button
            key="stop"
            type="button"
            class="go stop"
            onClick={() => {
              abort.current?.abort();
            }}
          >
            Stop
          </button>
        ) : (
          <button
            key="start"
            type="button"
            class="go"
            disabled={chosen.length === 0}
            onClick={() => {
              void start();
            }}
          >
            Start ({chosen.length} {chosen.length === 1 ? "method" : "methods"})
          </button>
        )}
        <p class="muted">Keep this tab in front while it measures.</p>
        <p>
          <a href="explore.html">Explore past results</a>
        </p>
      </aside>
    </div>
  );
}
