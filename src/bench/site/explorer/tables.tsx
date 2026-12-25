import {
  type AggRow,
  type BenchSession,
  thresholds,
} from "../../core/results/bench";
import { fmt } from "./format.ts";

// Tables for the graphs page: degradation thresholds and the aggregated
// results. Cell styling lives in graphs.html.

function Table(props: {
  heads: readonly string[];
  rows: readonly (readonly string[])[];
}) {
  return (
    <table>
      <thead>
        <tr>
          {props.heads.map(h => (
            <th key={h}>{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {props.rows.map((r, i) => (
          <tr key={i}>
            {r.map((c, j) => (
              <td key={j}>{c}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const dash = (v: number | null): string => (v === null ? "—" : String(v));

export function ThresholdTable(props: {
  session: BenchSession;
  rows: readonly AggRow[];
}) {
  const th = thresholds(props.rows);
  return props.session.mode === "time" ? (
    <Table
      heads={["Method", "first N with FPS < 60", "first N with FPS < 30"]}
      rows={th.map(t => [t.name, dash(t.fps60), dash(t.fps30)])}
    />
  ) : (
    <Table
      heads={[
        "Method",
        "first N with frame > 16.7 ms",
        "first N with frame > 33.3 ms",
      ]}
      rows={th.map(t => [t.name, dash(t.ms60), dash(t.ms30)])}
    />
  );
}

export function ResultsTable(props: {
  session: BenchSession;
  rows: readonly AggRow[];
}) {
  const note =
    props.session.mode === "time"
      ? "FPS is the presented rate at the cap; Drop/s is missed vsyncs per second."
      : "FPS here is an uncapped ceiling, not a perceived rate; the frame-cost thresholds are 16.7 / 33.3 ms equivalents.";
  return (
    <div>
      <h3>Results (medians over repeats)</h3>
      <Table
        heads={[
          "Method",
          "N",
          "Frame ms",
          "p95",
          "JS",
          "Browser",
          "FPS",
          "Drop/s",
        ]}
        rows={props.rows.map(r => [
          r.name,
          String(r.n),
          fmt(r.frame),
          fmt(r.frameP95),
          fmt(r.js),
          fmt(r.browser),
          fmt(r.delivered),
          fmt(r.dropped),
        ])}
      />
      <p class="note">{note}</p>
    </div>
  );
}
