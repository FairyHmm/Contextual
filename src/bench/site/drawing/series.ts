import type { PlanSeries } from "../../core/findings/spec.ts";
import { colorOf } from "./theme.ts";

// Shared ECharts series identity and colour.

export const envelope = (s: PlanSeries) => ({
  id: s.key,
  name: s.name,
  universalTransition: true,
});

export const colorOfSeries = (s: PlanSeries): string =>
  s.color ?? colorOf(s.name);
