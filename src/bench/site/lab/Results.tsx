import type { ResultRow } from "./model";

export interface ResultsProps {
  rows: readonly ResultRow[];
  session: string | null;
  status: string;
  running: boolean;
}

const ms = (v: number): string => v.toFixed(v < 10 ? 2 : 1);

export function Results(props: ResultsProps) {
  return (
    <section class="results">
      <p class="status">
        {props.status === ""
          ? "Set the conditions, then press Start. Results appear here."
          : props.status}
      </p>
      {props.rows.length === 0 ? null : (
        <>
          <table>
            <thead>
              <tr>
                <th>method</th>
                <th>frame ms</th>
                <th>JS ms</th>
                <th>browser ms</th>
              </tr>
            </thead>
            <tbody>
              {props.rows.map(r => (
                <tr key={r.name}>
                  <td>{r.name}</td>
                  <td>{ms(r.frame)}</td>
                  <td>{ms(r.js)}</td>
                  <td>{ms(r.browser)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p class="muted">
            Frame time cannot go below the screen's refresh. Raise N to tell
            fast methods apart.
          </p>
        </>
      )}
      {props.session === null || props.running ? null : (
        <p>
          <a class="button" href={`explore.html?session=${props.session}`}>
            Analyse →
          </a>
        </p>
      )}
    </section>
  );
}
