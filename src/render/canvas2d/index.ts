import type { VariantDef } from "../utils/types";
import { drawingMethods } from "./drawing";
import { glyphs } from "./glyphs";
import { putImageData } from "./imagedata";
import { path2DMethods } from "./path2d";
import { textpath } from "./textpath";

export const config = {
  default: "sprite",
  methods: {
    ...drawingMethods,
    ...path2DMethods,
    "put-image-data": {
      create: putImageData,
      supports: { color: ["none"] },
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
