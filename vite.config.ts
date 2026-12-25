import { fileURLToPath } from "node:url";

import preact from "@preact/preset-vite";
import { defineConfig } from "vite";
import glsl from "vite-plugin-glsl";

import { benchSessions, rootsFrom } from "./scripts/bench-sessions.ts";

const page = (name: string): string =>
  fileURLToPath(new URL(name, import.meta.url));

export default defineConfig({
  plugins: [
    preact(),
    glsl(),
    // dev server only: lists the bench sessions on this machine for explore.html
    benchSessions(
      rootsFrom(process.env["BENCH_LOG_ROOTS"], page(".").replace(/\/$/, "")),
    ),
  ],
  build: {
    rollupOptions: {
      input: {
        main: page("index.html"),
        bench: page("bench.html"),
        graphs: page("graphs.html"),
        explore: page("explore.html"),
      },
    },
  },
});
