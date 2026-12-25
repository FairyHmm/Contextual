import { useState } from "preact/hooks";

import { parseDefs } from "../../core/findings/definitions.ts";
import { useExplorer } from "./context";

// Export all custom definitions as JSON, or paste JSON to replace them.

export function Transfer() {
  const app = useExplorer();
  const [text, setText] = useState("");
  return (
    <details class="code">
      <summary>export / import custom definitions</summary>
      <textarea
        rows={6}
        spellcheck={false}
        value={text}
        placeholder="paste JSON to import, or press export"
        onInput={ev => {
          setText(ev.currentTarget.value);
        }}
      />
      <div class="row">
        <button
          type="button"
          onClick={() => {
            setText(JSON.stringify(app.defs, null, 2));
          }}
        >
          export
        </button>
        <button
          type="button"
          onClick={() => {
            app.updateDefs(parseDefs(text));
          }}
        >
          import (replaces)
        </button>
      </div>
    </details>
  );
}
