import {
  markDef,
  marksForShape,
  shapeOf,
} from "../src/bench/core/findings/marks.ts";
import { normalizeSpec } from "../src/bench/core/findings/normalize.ts";
import {
  chartOf,
  rec,
  seriesOf,
  wait,
  type Card,
  type CardCtx,
  type Check,
  type Fail,
} from "./explorer-audit-dom.ts";
import {
  checkFocus,
  checkTooltip,
  checkTransition,
} from "./explorer-audit-mark.ts";
import { checkAxisMenus, checkSlotMenus } from "./explorer-audit-menu.ts";
import { checkSpec, checkStories, checkUi } from "./explorer-audit-spec.ts";

const collectCards = (): Card[] =>
  [...document.querySelectorAll<HTMLElement>(".gallery .card")].map(el => {
    const raw: unknown = JSON.parse(el.dataset.spec ?? "{}");
    const spec = normalizeSpec(raw);
    const def = markDef(spec.mark);
    return {
      key: el.dataset.key ?? "",
      kind: el.dataset.kind ?? "",
      detector: el.dataset.detector === "1",
      spec,
      title: el.querySelector(".reason, b")?.textContent?.trim() ?? "",
      shapes: marksForShape(shapeOf(spec)).map(d => d.kind),
      layout: def.layout,
      slots: def.slots.map(s => ({ key: s.key, label: s.label })),
    };
  });

const openCard = async (card: Card): Promise<void> => {
  document
    .querySelector<HTMLElement>(
      `.gallery .card[data-key="${CSS.escape(card.key)}"]`,
    )
    ?.click();
  for (let i = 0; i < 100; i++) {
    const chart = chartOf();
    const mark = document.querySelector<HTMLElement>(".stage")?.dataset.mark;
    if (
      mark === card.spec.mark &&
      chart !== undefined &&
      seriesOf(chart).length > 0
    )
      break;
    await wait(50);
  }
};

const backToCards = async (): Promise<void> => {
  [...document.querySelectorAll<HTMLButtonElement>("header button")]
    .find(b => b.textContent?.trim() === "all charts")
    ?.click();
  for (let i = 0; i < 100; i++) {
    if (document.querySelectorAll(".gallery .card").length > 0) break;
    await wait(50);
  }
};

const contextOf = (card: Card, add: Fail): CardCtx | undefined => {
  const app = window.__explore;
  const chart = chartOf();
  const stage = document.querySelector<HTMLElement>(".stage");
  if (app === undefined || chart === undefined || stage === null) {
    add("R1", card, "chart did not open");
    return undefined;
  }
  const option = chart.getOption();
  if (!rec(option)) {
    add("R1", card, "no option");
    return undefined;
  }
  const check: Check = (ok, msg, rule = "R1") => {
    if (!ok) add(rule, card, msg);
  };
  const plan = "plan" in app.data.result ? app.data.result.plan : null;
  const marks = plan?.series.flatMap(s => s.marks) ?? [];
  const opts = [
    ...(document.querySelector(".slots select")?.querySelectorAll("option") ??
      []),
  ].map(o => o.value);
  return { card, check, app, chart, stage, option, marks, opts };
};

const auditCard = async (card: Card, add: Fail): Promise<void> => {
  await openCard(card);
  const ctx = contextOf(card, add);
  if (ctx === undefined) return;
  const { check, stage } = ctx;
  const parsed: unknown = JSON.parse(stage.dataset.spec ?? "null");
  check(
    JSON.stringify(parsed) === JSON.stringify(card.spec),
    "stage spec differs",
  );
  checkSpec(ctx);
  checkUi(ctx);
  if (card.spec.focus.length > 0) {
    const n = ctx.marks.filter(m => m.focus).length;
    check(
      n > 0 && n < ctx.marks.length,
      `focus is ${n}/${ctx.marks.length} marks`,
    );
  }
  await checkSlotMenus(ctx);
  await checkAxisMenus(ctx);
  await checkTooltip(ctx);
  await checkFocus(ctx);
  await checkTransition(ctx);
  await backToCards();
};

export async function auditExplorer(): Promise<string[]> {
  const cards = collectCards();
  const failures: string[] = [];
  const add: Fail = (rule, card, msg) => {
    failures.push(
      `${rule} [${card.key} ${card.kind} ${card.spec.mark}]: ${msg}`,
    );
  };
  checkStories(cards, add);
  for (const card of cards) await auditCard(card, add);
  return failures;
}
