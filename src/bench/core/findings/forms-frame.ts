import { type ChartPreset } from "./preset.ts";

// Frame/question presets (part one): distributions and frame views.

const TOP = { col: "n", op: "top" as const, value: "" };
const COMMON = { col: "n", op: "common" as const, value: "" };
const NONE = { compare: "none" as const };
const MED = (m: string) => ({
  summarise: { measure: m, stat: "median" as const },
  compare: "none" as const,
});

export const FRAME_FORMS: readonly ChartPreset[] = [
  { id: "line", title: "How cost grows with N", defaults: {} },
  {
    id: "scatter",
    title: "Our code against the browser",
    defaults: {
      mark: "point",
      encode: { x: "js", y: "browser", color: "name", panels: "" },
      steps: NONE,
    },
  },
  {
    id: "discs",
    title: "Each cell's JS and browser time",
    defaults: {
      mark: "point",
      encode: { x: "js", y: "browser", color: "family", size: "n", panels: "" },
      steps: NONE,
    },
  },
  {
    id: "strip",
    title: "Every frame, side by side",
    defaults: {
      table: "frames",
      mark: "point",
      encode: { x: "name", y: "interval", color: "name", panels: "" },
      steps: { keep: [TOP], compare: "none" },
      logX: false,
    },
  },
  {
    id: "trace",
    title: "Frame by frame",
    defaults: {
      table: "frames",
      mark: "line",
      encode: { x: "index", y: "interval", color: "run", panels: "" },
      steps: { keep: [TOP], compare: "none" },
      logX: false,
    },
  },
  {
    id: "hist",
    title: "How frame times are spread",
    defaults: {
      table: "frames",
      mark: "ridge",
      encode: { x: "interval", color: "name", panels: "" },
      steps: { keep: [TOP], group: "name", compare: "none" },
      logY: false,
    },
  },
  {
    id: "refreshes",
    title: "Which refreshes got a new frame",
    defaults: {
      table: "frames",
      mark: "point",
      encode: { x: "refresh", y: "name", color: "", panels: "run" },
      steps: { keep: [TOP], compare: "none" },
      logX: false,
      logY: false,
    },
    requires: ["capped"],
  },
  {
    id: "radar",
    title: "Each family's shape across conditions",
    defaults: {
      mark: "radar",
      layout: "polar",
      encode: { x: "condition", y: "frame", color: "family", panels: "" },
      steps: MED("frame"),
      logX: false,
      logY: false,
    },
    requires: ["multi-condition"],
  },
  {
    id: "winners",
    title: "Which family wins each condition",
    defaults: {
      mark: "link",
      layout: "flow",
      encode: {
        y: "frame",
        source: "condition",
        target: "family",
        panels: "",
      },
      steps: { keep: [COMMON], compare: "none" },
      logX: false,
      logY: false,
    },
  },
];
