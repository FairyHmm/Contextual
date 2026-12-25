import { tmpdir } from "node:os";
import { join } from "node:path";

import { firefox } from "playwright";
import { createServer } from "vite";

// Screen-rule check for the explorer: loads the discovered runs, opens every
// card, and asserts rules 1 to 5. Run: node scripts/check-explorer.ts

const server = await createServer({
  root: process.cwd(),
  cacheDir: join(tmpdir(), "opencode", `vite-check-explorer-${process.pid}`),
  logLevel: "error",
  server: { host: "127.0.0.1", port: 0 },
});
await server.listen();
const addr = server.httpServer?.address();
const port = typeof addr === "object" && addr !== null ? addr.port : 0;
const browser = await firefox.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
const pageErrors: string[] = [];
page.on("pageerror", e => pageErrors.push(e.message));
await page.addInitScript(() => {
  try {
    localStorage.clear();
  } catch {}
});
await page.goto(`http://127.0.0.1:${port}/explore.html`, {
  waitUntil: "domcontentloaded",
});
await page.waitForFunction(
  () => {
    const e = window.__explore;
    return (
      e !== undefined &&
      e.sessions.length > 0 &&
      e.sessions.every(s => s.frames.n > 0) &&
      document.querySelectorAll(".gallery .card").length > 0
    );
  },
  null,
  { timeout: 120000, polling: 250 },
);
await page.addScriptTag({
  type: "module",
  url: "/scripts/explorer-audit-run.ts",
});
await page.waitForFunction(() => window.__explorerCheck !== undefined, null, {
  timeout: 600000,
  polling: 250,
});
const failures = await page.evaluate(async () => {
  const result = await window.__explorerCheck;
  return result ?? [];
});
for (const e of pageErrors) failures.push(`pageerror: ${e}`);
const cards = await page.locator(".gallery .card").count();
await browser.close();
await server.close();
if (failures.length > 0) {
  console.error(`\n${failures.length} failure(s):`);
  for (const f of failures) console.error(`- ${f}`);
  process.exit(1);
}
console.log(`ok: ${cards} cards checked`);
