import type { VariantDef } from "../utils/types";
import { rules } from "./rules";
import { styleMethods } from "./style";
import { typed } from "./typed";
import { varsMethods } from "./vars";

export const config = {
  default: "translate",
  methods: {
    ...styleMethods,
    ...varsMethods,
    typed,
    rules,
  },
  // These move a shared class/var/rule and never set a per-object colour.
  color: ["translate", "transform", "inline", "contain", "will-change"],
} satisfies VariantDef;
