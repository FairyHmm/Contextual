import { driverFor } from "./app/loop";
import { parseParams } from "./app/params";
import { resolve } from "./render";
import { createHud } from "./render/utils/hud";
import { resolveMotion } from "./sim";

const stage = document.getElementById("stage");
if (stage === null) throw new Error(`#stage is missing from the page`);
stage.replaceChildren();

async function run(host: HTMLElement): Promise<void> {
  const {
    variant,
    method,
    n,
    seed,
    freeze,
    motion,
    pointer,
    color,
    glyph,
    style,
    hud,
    pool,
  } = parseParams(location.search);
  const create = resolve(variant, method);
  const sim = resolveMotion(motion)(n, seed, {
    pointer,
    glyph,
    ...(pool === null ? {} : { pool }),
  });
  if (color === "speed") sim.world.colorSpeed = true;
  sim.world.style = style;
  const renderer = create(host, sim.world);
  await renderer.ready;
  const panel = hud ? createHud() : null;
  const onFrame = panel
    ? (fps: number, ms: number) => {
        panel.update(fps, ms, n, motion, sim.world.pointer);
      }
    : undefined;
  await driverFor(freeze, onFrame)(sim, renderer);
}

void run(stage).catch((error: unknown) => {
  stage.textContent = String(error);
});
