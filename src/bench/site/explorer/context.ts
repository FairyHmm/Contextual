import { createContext } from "preact";
import { useContext } from "preact/hooks";

import type { CustomDefs } from "../../core/findings/definitions.ts";
import type { Discovery } from "../../core/findings/discover.ts";
import type { ChartPreset } from "../../core/findings/preset.ts";
import type { ChartSpec, Encoding } from "../../core/findings/spec.ts";
import type { ExploreSession } from "../../core/results/session.ts";
import type { SessionSource } from "../storage/sources.ts";
import type { ExploreData } from "./useExploreData";

export type Drawer = "" | "suggest" | "custom";
export type DiscoveryScope = "selected" | "all";
export type PickerMode = "draw" | "views" | "findings";

export interface Explorer {
  readonly sessions: readonly ExploreSession[];
  readonly sources: readonly SessionSource[];
  readonly busy: string;
  readonly view: ChartSpec;
  readonly selected: readonly string[];
  readonly defs: CustomDefs;
  readonly plotId: string;
  readonly found: Discovery | null;
  readonly scope: DiscoveryScope;
  readonly drawer: Drawer;
  readonly picker: PickerMode;
  readonly data: ExploreData;
  readonly canRun: boolean;
  loadFolder(files: FileList): void;
  loadSources(list: readonly SessionSource[]): void;
  select(ids: readonly string[]): void;
  updateView(patch: Partial<ChartSpec>): void;
  setSlot(key: keyof Encoding, value: string | readonly string[]): void;
  applyView(next: ChartSpec, keepSelection: boolean): void;
  applyForm(form: ChartPreset): void;
  updateDefs(next: CustomDefs): void;
  togglePlot(id: string): void;
  setScope(scope: DiscoveryScope): void;
  toggleDrawer(drawer: Drawer): void;
  setPicker(mode: PickerMode): void;
}

export const ExplorerContext = createContext<Explorer | null>(null);

export function useExplorer(): Explorer {
  const app = useContext(ExplorerContext);
  if (app === null) throw new Error("Explorer context is missing");
  return app;
}
