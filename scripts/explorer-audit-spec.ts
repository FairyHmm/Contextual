import { tableForSpec } from "../src/bench/core/findings/preset.ts";
import { rowsWhere } from "../src/bench/core/stats/query.ts";
import {
  arr,
  type Card,
  type CardCtx,
  type Fail,
} from "./explorer-audit-dom.ts";

const storyOf = (c: Card): string => {
  const keep = (c.spec.steps.keep ?? []).filter(
    f => f.col !== "n" && f.col !== "family",
  );
  return `${c.detector ? c.kind : ""}|${JSON.stringify({
    ...c.spec,
    form: "",
    title: "",
    focus: [],
    sessions: [...c.spec.sessions].sort(),
    steps: {
      ...c.spec.steps,
      keep: [...keep].sort((a, b) =>
        `${a.col}|${a.op}|${a.value}`.localeCompare(
          `${b.col}|${b.op}|${b.value}`,
        ),
      ),
    },
  })}`;
};

export function checkStories(cards: readonly Card[], fail: Fail): void {
  const seen = new Map<string, string>();
  for (const card of cards) {
    const key = storyOf(card);
    if (seen.has(key)) fail("R2", card, `duplicate story of ${seen.get(key)}`);
    seen.set(key, card.key);
    for (const [col, word] of [
      ["n", "at N ="],
      ["family", "for family"],
    ] as const) {
      const vals = new Set(
        [...(card.spec.steps.keep ?? []), ...card.spec.focus]
          .filter(f => f.col === col)
          .flatMap(f => f.value.split(","))
          .filter(Boolean),
      );
      if (vals.size > 1 && !card.title.includes(word))
        fail("R2", card, `merged ${col} values missing from sentence`);
    }
  }
}

export function checkSpec(ctx: CardCtx): void {
  const { card, check, app } = ctx;
  const spec = card.spec;
  check(card.layout === spec.layout, "layout wrong");
  check(card.shapes.includes(spec.mark), "mark does not fit shape");
  check(
    spec.bins === 60 && spec.cap === 30000 && spec.agg === "median",
    "fixed bins/cap/agg changed",
  );
  for (const f of spec.steps.keep ?? [])
    check(f.col === "n", `keep ${f.col} has no control`);
  for (const [k, v] of Object.entries(spec.encode)) {
    const used = Array.isArray(v)
      ? v.length > 0
      : typeof v === "string" && v !== "";
    check(
      !used || card.slots.some(s => s.key === k),
      `encode.${k} has no slot`,
    );
  }
  check(
    spec.table === tableForSpec(spec, app.data.chosen),
    "table not derived from columns",
  );
}

export function checkUi(ctx: CardCtx): void {
  const { card, check, option } = ctx;
  const spec = card.spec;
  const opts = [
    ...(document.querySelector(".slots select")?.querySelectorAll("option") ??
      []),
  ].map(o => o.value);
  check(opts.join(",") === card.shapes.join(","), "draw-as options wrong");
  const onAxes = spec.layout === "cartesian" || spec.layout === "matrix";
  for (const key of ["x", "y"] as const) {
    const a = arr(option[key === "x" ? "xAxis" : "yAxis"])[0];
    const has = card.slots.some(s => s.key === key);
    if (onAxes) check(has || a !== undefined, `${key} axis missing`);
    if (onAxes && a !== undefined) {
      const name = typeof a["name"] === "string" ? a["name"] : "";
      const editable = a["triggerEvent"] === true && /▾/.test(name);
      check(editable === has, `${key} axis editability wrong`);
    }
  }
  const labels = [...document.querySelectorAll(".slots button.slot")].map(b =>
    b.querySelector("span")?.textContent?.trim(),
  );
  const rowSlots = card.slots
    .filter(s => !(onAxes && (s.key === "x" || s.key === "y")))
    .map(s => s.label);
  check(labels.join("|") === rowSlots.join("|"), "slot labels wrong");
  checkNToggles(ctx);
}

function checkNToggles(ctx: CardCtx): void {
  const { card, check, app } = ctx;
  const nCol = app.data.table.cols["n"];
  if (nCol === undefined) return;
  const active = new Set(
    rowsWhere(app.data.table, card.spec.steps.keep ?? []).map(i =>
      Number(nCol[i]),
    ),
  );
  const all = new Set(nCol.map(Number).filter(Number.isFinite));
  const btns = document.querySelectorAll<HTMLElement>(".n-row button");
  check(btns.length === all.size, "N toggle count wrong");
  for (const b of btns)
    check(
      b.classList.contains("on") === active.has(Number(b.textContent)),
      `N toggle ${b.textContent} state wrong`,
    );
  const topN = (card.spec.steps.keep ?? []).some(
    f => f.col === "n" && (f.op === "top" || f.op === "common"),
  );
  if (topN)
    check(
      (document.querySelector(".notes")?.textContent ?? "") !== "",
      "resolved N note missing",
    );
}
