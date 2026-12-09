import type { VariantDef } from "../utils/types";
import { glyphs } from "./glyphs";
import { rules } from "./rules";
import { styleMethods } from "./style";
import { textpath } from "./textpath";
import { typed } from "./typed";
import { varsMethods } from "./vars";
import { waapi } from "./waapi";

export const config = {
  default: "translate",
  methods: {
    ...styleMethods,
    ...varsMethods,
    typed: { create: typed, supports: { color: ["none"] } },
    rules: { create: rules, supports: { color: ["none"] } },
    waapi: {
      create: waapi,
      supports: { motion: ["orbit"], color: ["none"] },
    },
    glyphs: {
      create: glyphs,
      supports: {
        motion: ["line", "clusters", "boids", "orbit"],
        glyph: ["roll", "static", "ascii"],
        color: ["none"],
      },
    },
    textpath: {
      create: textpath,
      supports: { motion: ["textpath"], color: ["none"] },
    },
  },
} satisfies VariantDef;
