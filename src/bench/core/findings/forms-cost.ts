import { type ChartPreset } from "./preset.ts";

// Cost/question presets (part two): bars, ranges, transforms and heat.

const COMMON = { col: "n", op: "common" as const, value: "" };
const NONE = { compare: "none" as const };
const MED = (m: string) => ({
  summarise: { measure: m, stat: "median" as const },
  compare: "none" as const,
});

export const COST_FORMS: readonly ChartPreset[] = [
  {
    id: "bars",
    title: "Our code and the browser, per method",
    defaults: {
      mark: "bar",
      encode: { x: "name", y: ["js", "browser"], color: "", panels: "" },
      steps: {
        keep: [COMMON],
        summarise: { measure: ["js", "browser"], stat: "median" },
        compare: "none",
      },
      logX: false,
      logY: false,
    },
  },
  {
    id: "ranges",
    title: "Typical and worst frames, per method",
    defaults: {
      table: "frames",
      mark: "range",
      encode: { x: "name", y: "interval", panels: "" },
      steps: { keep: [COMMON], group: "name", compare: "none" },
      logX: false,
      logY: true,
    },
  },
  {
    id: "slots",
    title: "How many refreshes each frame took",
    defaults: {
      table: "frames",
      mark: "bar",
      encode: { x: "name", y: "interval", color: "slot", panels: "" },
      steps: {
        keep: [COMMON],
        summarise: { measure: "interval", stat: "share" },
        compare: "none",
      },
      logX: false,
      logY: false,
    },
  },
  {
    id: "ratio",
    title: "Cost compared with a baseline",
    defaults: {
      mark: "line",
      encode: { x: "n", y: "frame", color: "name", panels: "" },
      steps: {
        summarise: { measure: "frame", stat: "median" },
        compare: "ratio",
        baseline: "html/translate",
      },
    },
  },
  {
    id: "slope",
    title: "How fast cost grows between sizes",
    defaults: {
      mark: "line",
      encode: { x: "n", y: "frame", color: "name", panels: "" },
      steps: {
        summarise: { measure: "frame", stat: "median" },
        compare: "slope",
      },
      logX: true,
      logY: false,
    },
  },
  {
    id: "bands",
    title: "Each family as a band",
    defaults: {
      mark: "line",
      encode: { x: "n", y: "frame", color: "name", panels: "" },
      steps: MED("frame"),
    },
  },
  {
    id: "windows",
    title: "Mean frame time in each half second",
    defaults: {
      table: "frames",
      mark: "line",
      encode: { x: "window", y: "interval", color: "name", panels: "" },
      steps: {
        keep: [COMMON],
        summarise: { measure: "interval", stat: "mean" },
        compare: "none",
      },
      logX: false,
      logY: true,
    },
  },
  {
    id: "heat",
    title: "Where frames fall: our JS against the browser",
    defaults: {
      table: "frames",
      mark: "heat",
      layout: "matrix",
      encode: { x: "js", y: "browser", shade: "interval", panels: "" },
      steps: NONE,
      logX: true,
      logY: true,
    },
  },
];
