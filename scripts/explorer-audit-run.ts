import { auditExplorer } from "./explorer-audit.ts";

Reflect.set(window, "__explorerCheck", auditExplorer());
