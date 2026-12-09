import type { VariantDef } from "../utils/types";
import { animate } from "./animate";
import { glyphs } from "./glyphs";
import { manyMethods } from "./many";
import { pathMethods } from "./path";
import { shapeMethods } from "./shapes";
import { textpath } from "./textpath";

export const many = {
  default: "translate",
  methods: {
    ...manyMethods,
    ...shapeMethods,
    animate: {
      create: animate,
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
  },
} satisfies VariantDef;

export const single = {
  default: "d-rel",
  methods: {
    ...pathMethods,
    textpath: {
      create: textpath,
      supports: { motion: ["textpath"], color: ["none"] },
    },
  },
} satisfies VariantDef;
