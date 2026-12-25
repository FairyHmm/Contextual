import type { CardCtx } from "./explorer-audit-dom.ts";
import {
  chartOf,
  fire,
  idsOf,
  rec,
  seriesOf,
  tipOk,
  transformOf,
  wait,
} from "./explorer-audit-dom.ts";

export async function checkTooltip(ctx: CardCtx): Promise<void> {
  const { card, check, chart } = ctx;
  if (card.spec.mark === "link") {
    const path = chart
      .getZr()
      .storage.getDisplayList(true)
      .find(el => el.type === "path");
    if (path === undefined) {
      check(false, "no flow link to hover", "R4");
      return;
    }
    const b = path.getBoundingRect();
    const tr = transformOf(path);
    const x = b.x + b.width / 2;
    const y = b.y + b.height / 2;
    fire(
      chart,
      "mousemove",
      tr[0] * x + tr[2] * y + tr[4],
      tr[1] * x + tr[3] * y + tr[5],
    );
    await wait(120);
    const tip =
      document.querySelector(".explore-tip")?.textContent?.trim() ?? "";
    fire(chart, "mousemove", 4, 4);
    check(
      tipOk(tip),
      `flow tooltip bad ${JSON.stringify(tip.slice(0, 60))}`,
      "R4",
    );
    return;
  }
  const si = seriesOf(chart).findIndex(
    s => Array.isArray(s["data"]) && s["data"].length > 0,
  );
  if (si < 0) {
    check(false, "no data for tooltip", "R4");
    return;
  }
  chart.dispatchAction({ type: "showTip", seriesIndex: si, dataIndex: 0 });
  await wait(80);
  const tip = document.querySelector(".explore-tip")?.textContent?.trim() ?? "";
  chart.dispatchAction({ type: "hideTip" });
  check(tipOk(tip), `tooltip bad ${JSON.stringify(tip.slice(0, 60))}`, "R4");
}

export async function checkFocus(ctx: CardCtx): Promise<void> {
  const { card, check, app, chart, marks } = ctx;
  if (card.spec.mark === "link" || card.spec.mark === "radar") return;
  const had = app.view.focus.length > 0;
  const target = had ? marks.find(m => m.focus) : marks[0];
  const series = seriesOf(chart);
  const si =
    target === undefined
      ? -1
      : series.findIndex(
          s =>
            Array.isArray(s["data"]) &&
            s["data"].some(d => rec(d) && d["id"] === target.key),
        );
  const px =
    si < 0 || target === undefined
      ? null
      : chart.convertToPixel({ seriesIndex: si }, [
          target.x ?? 0,
          target.y ?? 0,
        ]);
  if (si < 0 || !Array.isArray(px) || !px.every(Number.isFinite)) {
    check(false, "focus mark not clickable");
    return;
  }
  fire(chart, "mousemove", px[0], px[1]);
  fire(chart, "click", px[0], px[1]);
  await wait(100);
  const after = app.view.focus.length > 0;
  check(had !== after, "mark click did not toggle focus");
  if (!had && after) {
    fire(chart, "click", px[0], px[1]);
    await wait(100);
    check(app.view.focus.length === 0, "second click did not clear focus");
  }
}

export async function checkTransition(ctx: CardCtx): Promise<void> {
  const { card, check, chart, opts } = ctx;
  const target =
    opts.find(m => m !== card.spec.mark && m !== "radar") ??
    opts.find(m => m !== card.spec.mark);
  if (target === undefined) return;
  const instance = chart.id;
  const before = idsOf(chart);
  const select = document.querySelector<HTMLSelectElement>(".slots select");
  if (select === null) return;
  select.value = target;
  select.dispatchEvent(new Event("change", { bubbles: true }));
  for (let i = 0; i < 100; i++) {
    if (document.querySelector<HTMLElement>(".stage")?.dataset.mark === target)
      break;
    await wait(50);
  }
  await wait(60);
  const next = chartOf();
  check(
    next !== undefined && next.id === instance,
    "chart instance changed",
    "R5",
  );
  if (next !== undefined && card.spec.mark !== "radar" && target !== "radar")
    check(idsOf(next) === before, "series/data ids changed with mark", "R5");
}
