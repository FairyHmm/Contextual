import { readdir } from "node:fs/promises";
import { join } from "node:path";

// One folder walker for the Node tools (the dev-server listing and the
// discovery CLI): a bench session is a folder holding both runs.csv and
// frames.csv. Skip node_modules everywhere so dependency trees are cheap.
export async function findSessionDirs(root: string): Promise<string[]> {
  const out: string[] = [];
  const walk = async (dir: string): Promise<void> => {
    let entries;
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    const names = new Set(entries.map(e => e.name));
    if (names.has("runs.csv") && names.has("frames.csv")) out.push(dir);
    for (const e of entries) {
      if (e.isDirectory() && e.name !== "node_modules")
        await walk(join(dir, e.name));
    }
  };
  await walk(root);
  return out.sort();
}
