import type { CardCtx } from "./explorer-audit-dom.ts";
import { axisPoints, fire, wait } from "./explorer-audit-dom.ts";

const menuButton = (pop: HTMLElement, label: string): HTMLElement | undefined =>
  [...pop.querySelectorAll<HTMLElement>("button")].find(
    x => x.textContent?.trim() === label,
  );

export async function checkSlotMenus(ctx: CardCtx): Promise<void> {
  const { card, check, stage } = ctx;
  const spec = card.spec;
  for (const btn of document.querySelectorAll<HTMLElement>(
    ".slots button.slot",
  )) {
    const rect = btn.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    btn.dispatchEvent(
      new MouseEvent("click", { bubbles: true, clientX: cx, clientY: cy }),
    );
    await wait(25);
    const pop = document.querySelector<HTMLElement>(".slot-pop");
    if (pop === null) {
      check(false, "slot menu did not open", "R3");
      continue;
    }
    const r = pop.getBoundingClientRect();
    const st = stage.getBoundingClientRect();
    const dist = Math.hypot(
      Math.max(r.left - cx, 0, cx - r.right),
      Math.max(r.top - cy, 0, cy - r.bottom),
    );
    check(dist <= 40, "slot menu far from click", "R3");
    check(
      r.left >= st.left - 1 &&
        r.top >= st.top - 1 &&
        r.right <= st.right + 1 &&
        r.bottom <= st.bottom + 1,
      "slot menu leaves stage",
      "R3",
    );
    const group = pop.querySelector<HTMLSelectElement>(
      "select[title='group rows']",
    );
    if (group !== null)
      check(group.value === (spec.steps.group ?? ""), "group control wrong");
    for (const [label, on] of [
      ["log x", spec.logX],
      ["log y", spec.logY],
    ] as const) {
      const b = menuButton(pop, label);
      if (b !== undefined)
        check(b.classList.contains("on") === on, `${label} state wrong`);
    }
    const cmp = menuButton(pop, "as is");
    if (cmp !== undefined)
      check(
        cmp.classList.contains("on") ===
          ((spec.steps.compare ?? "none") === "none"),
        "compare state wrong",
      );
    btn.dispatchEvent(
      new MouseEvent("click", { bubbles: true, clientX: cx, clientY: cy }),
    );
    await wait(25);
  }
}

export async function checkAxisMenus(ctx: CardCtx): Promise<void> {
  const { check, chart, stage } = ctx;
  for (const p of axisPoints(chart)) {
    fire(chart, "mousemove", p.x, p.y);
    fire(chart, "click", p.x, p.y);
    await wait(60);
    const pop = document.querySelector<HTMLElement>(".slot-pop");
    if (pop === null) {
      check(false, `axis menu did not open at ${p.text}`, "R3");
      continue;
    }
    const r = pop.getBoundingClientRect();
    const st = stage.getBoundingClientRect();
    const dist = Math.hypot(
      Math.max(r.left - p.x, 0, p.x - r.right),
      Math.max(r.top - p.y, 0, p.y - r.bottom),
    );
    check(dist <= 40, "axis menu far from click", "R3");
    check(
      r.left >= st.left - 1 &&
        r.top >= st.top - 1 &&
        r.right <= st.right + 1 &&
        r.bottom <= st.bottom + 1,
      "axis menu leaves stage",
      "R3",
    );
    fire(chart, "click", p.x, p.y);
    await wait(40);
  }
}
