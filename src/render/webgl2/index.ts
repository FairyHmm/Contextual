import type { VariantDef } from "../utils/types";
import { glow } from "./glow";
import { glyphs } from "./glyphs";
import { pointsMethods } from "./points";
import { quadsMethods } from "./quads";
import { textpath } from "./textpath";
import { texture } from "./texture";
import { vertexId } from "./vertex-id";

export const config = {
  default: "points-texture",
  methods: {
    ...quadsMethods,
    ...pointsMethods,
    "vertex-id": vertexId,
    texture,
    glyphs: {
      create: glyphs,
      supports: {
        motion: ["line", "clusters", "boids", "orbit"],
        glyph: ["roll", "static", "ascii"],
      },
    },
    glow,
    textpath: {
      create: textpath,
      supports: { motion: ["textpath"], color: ["none"] },
    },
  },
} satisfies VariantDef;
