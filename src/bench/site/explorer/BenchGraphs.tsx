import { useEffect, useState } from "preact/hooks";

import {
  DEFAULT_CHARTS,
  type AggRow,
  type BenchSession,
  aggregateRuns,
} from "../../core/results/bench";
import { EChart } from "../drawing/EChart";
import { barsOption, linesOption } from "../drawing/legacy.ts";
import type { ChartOption } from "../drawing/option.ts";
import { loadSession, sessionIds, watchSession } from "../storage/store";
import { fmt } from "./format";
import { ResultsTable, ThresholdTable } from "./tables";

// The graphs tab: follows one bench session in localStorage (written by the
// runner/lab, the stage iframe, or the bench suite's --open-graphs) and
// draws the charts the session asked for. While the session is unfinished
// the store watch keeps the tab live.

function seriesOf(
  rows: readonly AggRow[],
  names: readonly string[],
  y: (r: AggRow) => number,
): { name: string; points: { x: number; y: number }[] }[] {
  return names.map(name => ({
    name,
    points: rows.filter(r => r.name === name).map(r => ({ x: r.n, y: y(r) })),
  }));
}

function metaOf(session: BenchSession): string {
  const windowText =
    session.mode === "time"
      ? `${session.seconds} s after ${session.warmupSeconds} s warm-up @ ${session.hz} Hz`
      : `${session.frames} frames after ${session.warmupFrames} warm-up`;
  const parts = [
    `mode ${session.mode}`,
    `motion ${session.motion}`,
    session.query ? `query ${session.query}` : "no extra query",
    `runs ${session.runs}`,
    `order ${session.order}`,
    windowText,
    `created ${session.createdAt}`,
    session.done ? "done" : "running…",
  ];
  return parts.join(" · ");
}

function EmptyGraphs(props: { id: string | null }) {
  const stored = sessionIds();
  return (
    <div>
      <h2>Bench graphs</h2>
      <p>
        No session found{props.id === null ? "" : ` for “${props.id}”`}. Start
        one from <a href="/">the lab</a> (the dev-server runner), or run the
        bench suite with <code>--open-graphs</code>.
      </p>
      {stored.length > 0 && (
        <div>
          <p>Stored sessions:</p>
          <ul>
            {stored.map(sid => (
              <li key={sid}>
                <a href={`graphs.html?session=${sid}`}>{sid}</a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function Chart(props: { title: string; height: number; option: ChartOption }) {
  return (
    <section class="chart">
      <h3>{props.title}</h3>
      <EChart height={props.height} option={props.option} />
    </section>
  );
}

function SessionCharts(props: {
  session: BenchSession;
  rows: readonly AggRow[];
}) {
  const { session, rows } = props;
  const names = [...new Set(rows.map(r => r.name))];
  const wanted =
    session.charts.length > 0 ? session.charts : [...DEFAULT_CHARTS];
  const time = session.mode === "time";
  const maxN = Math.max(...rows.map(r => r.n));
  const splitRows = rows
    .filter(r => r.n === maxN)
    .map(r => ({ name: r.name, a: r.js, b: r.browser }))
    .toSorted((a, b) => b.a + b.b - (a.a + a.b));
  return (
    <>
      {wanted.includes("headline") && (
        <Chart
          title={time ? "Delivered FPS vs N" : "Frame ms vs N (uncapped cost)"}
          height={340}
          option={linesOption(
            seriesOf(rows, names, r => (time ? r.delivered : r.frame)),
            {
              xLabel: "objects (N)",
              yLabel: time ? "FPS" : "frame ms",
              hlines: time
                ? [
                    { y: 60, label: "60 fps" },
                    { y: 30, label: "30 fps" },
                  ]
                : [
                    { y: 1000 / 60, label: "16.7 ms" },
                    { y: 1000 / 30, label: "33.3 ms" },
                  ],
            },
          )}
        />
      )}
      {wanted.includes("split") && (
        <Chart
          title={`JS / Browser split at N = ${fmt(maxN)} (median ms)`}
          height={splitRows.length * 34 + 110}
          option={barsOption(splitRows, {
            aLabel: "JS (step + render)",
            bLabel: "Browser",
          })}
        />
      )}
      {wanted.includes("p95") && (
        <Chart
          title="p95 frame interval vs N"
          height={290}
          option={linesOption(
            seriesOf(rows, names, r => r.frameP95),
            {
              xLabel: "objects (N)",
              yLabel: "p95 ms",
            },
          )}
        />
      )}
    </>
  );
}

export function BenchGraphs(props: { sessionId: string | null }) {
  const [id] = useState(() => props.sessionId ?? sessionIds()[0] ?? null);
  const [session, setSession] = useState<BenchSession | null>(() =>
    id === null ? null : loadSession(id),
  );
  useEffect(
    () => (id === null ? undefined : watchSession(id, setSession)),
    [id],
  );

  if (id === null || session === null) return <EmptyGraphs id={id} />;
  const rows = aggregateRuns(session.results);
  return (
    <div>
      <h2>Bench graphs</h2>
      <p class="meta">{metaOf(session)}</p>
      <p class="links">
        {`session ${session.id} · ${session.results.length} run(s) · `}
        <a href={`graphs.html?session=${session.id}`}>link</a>
        {" · "}
        <a href="/">new run</a>
      </p>
      {session.errors.length > 0 && (
        <p class="err">{session.errors.join("\n")}</p>
      )}
      {rows.length > 0 ? (
        <div>
          <h3>Thresholds</h3>
          <ThresholdTable session={session} rows={rows} />
          <SessionCharts session={session} rows={rows} />
          <ResultsTable session={session} rows={rows} />
        </div>
      ) : (
        <p>Waiting for results… this tab updates as each run lands.</p>
      )}
    </div>
  );
}
