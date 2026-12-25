import { driverFor } from "./app/loop";
import { parseParams } from "./app/params";
import {
  BENCH_KEYS,
  benchOptionsOf,
  benchSessionMeta,
  demoQueryOf,
} from "./bench/core/methods/protocol";
import { toStored } from "./bench/core/results/frames.ts";
import { measureRun } from "./bench/measure/driver";
import { putFrames } from "./bench/site/storage/framestore.ts";
import { appendError, appendResult } from "./bench/site/storage/store.ts";
import { resolve } from "./render";
import { createHud } from "./render/utils/hud";
import { resolveMotion } from "./sim";

const stage = document.getElementById("stage");
if (stage === null) throw new Error(`#stage is missing from the page`);
stage.replaceChildren();

/**
 * The bench protocol of this stage URL (null for a normal load). A malformed
 * one would throw before the runner is told anything and leave it waiting for
 * its timeout, so the parent hears about it first.
 */
function parsedBench(): ReturnType<typeof benchOptionsOf> {
  try {
    return benchOptionsOf(location.search);
  } catch (error) {
    const session = new URLSearchParams(location.search).get(
      BENCH_KEYS.session,
    );
    if (window.parent !== window && session !== null) {
      window.parent.postMessage(
        { type: "contextual-bench-error", session },
        location.origin,
      );
    }
    throw error;
  }
}

async function run(host: HTMLElement): Promise<void> {
  const params = parseParams(location.search);
  const create = resolve(params.variant, params.method);
  const sim = resolveMotion(params.motion)(params.n, params.seed, {
    pointer: params.pointer,
    glyph: params.glyph,
    ...(params.pool === null ? {} : { pool: params.pool }),
  });
  if (params.color === "speed") sim.world.colorSpeed = true;
  sim.world.style = params.style;
  const renderer = create(host, sim.world);
  await renderer.ready;
  // Bench mode (`?bench=1`, driven by the runner/lab stage iframe): measure
  // instead of running live, append the result to the session store, tell the
  // parent, and stop.
  const bench = parsedBench();
  if (bench !== null) {
    const methodName = params.method ?? "default";
    const name = `${params.variant}/${methodName}`;
    const meta = benchSessionMeta(
      bench,
      params.motion,
      demoQueryOf(location.search),
    );
    const notice = (type: string): void => {
      if (window.parent !== window) {
        window.parent.postMessage(
          { type, session: bench.session },
          location.origin,
        );
      }
    };
    try {
      const { summary, frames } = await measureRun(sim, renderer, bench);
      // The frames go to the explorer's store; a failure here must not lose
      // the summary, which is the part the graphs page needs.
      await putFrames(
        toStored(bench.session, name, params.n, bench.run, frames),
      ).catch(() => undefined);
      appendResult(
        bench.session,
        {
          variant: params.variant,
          method: methodName,
          name,
          n: params.n,
          run: bench.run,
          ...summary,
        },
        meta,
      );
      notice("contextual-bench-result");
    } catch (error) {
      appendError(
        bench.session,
        `${name} n=${params.n}: ${String(error)}`,
        meta,
      );
      notice("contextual-bench-error");
      throw error;
    }
    return;
  }
  const panel = params.hud ? createHud() : null;
  const onFrame = panel
    ? (fps: number, ms: number) => {
        panel.update(fps, ms, params.n, params.motion, sim.world.pointer);
      }
    : undefined;
  await driverFor(params.freeze, onFrame)(sim, renderer);
}

// A bare address is a person at the front page: the lab. Anything with
// parameters is the stage itself (the lab's preview, a measurement, the harness).
if (location.search === "" && window.parent === window) {
  void import("./bench/site/lab/mount").then(m => {
    m.mountLab();
  });
} else {
  void run(stage).catch((error: unknown) => {
    stage.textContent = String(error);
  });
}
