import { render } from "preact";

import { Lab } from "./Lab";

// Puts the lab on the front page (main.ts calls this for a bare URL).
export function mountLab(): void {
  document.getElementById("stage")?.remove();
  const root = document.createElement("div");
  document.body.append(root);
  render(<Lab />, root);
}
