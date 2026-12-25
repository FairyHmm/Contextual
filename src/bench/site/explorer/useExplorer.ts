import { useEffect, useState } from "preact/hooks";

import type { CustomDefs } from "../../core/findings/definitions.ts";
import {
  type Discovery,
  detectorsOf,
  discover,
} from "../../core/findings/discover.ts";
import { shapeOf } from "../../core/findings/marks.ts";
import {
  specForPreset,
  withTable,
  type ChartPreset,
} from "../../core/findings/preset.ts";
import type { ChartSpec, Encoding } from "../../core/findings/spec.ts";
import { DEFAULT_SPEC } from "../../core/findings/spec.ts";
import type { ExploreSession } from "../../core/results/session.ts";
import { loadDefs, saveDefs } from "../storage/defs.ts";
import {
  type DiscoveryScope,
  type Drawer,
  type Explorer,
  type PickerMode,
} from "./context";
import { useExploreData } from "./useExploreData";
import { useSessionLoad } from "./useSessionLoad";

export function useExplorerState(): Explorer {
  const [view, setView] = useState<ChartSpec>(DEFAULT_SPEC);
  const [defs, setDefs] = useState<CustomDefs>(() => loadDefs());
  const [plotId, setPlotId] = useState("");
  const [found, setFound] = useState<Discovery | null>(null);
  const [scope, setScopeState] = useState<DiscoveryScope>("selected");
  const [drawer, setDrawer] = useState<Drawer>("");
  const [picker, setPicker] = useState<PickerMode>("draw");
  const selected = view.sessions;
  const { sessions, sources, busy, loadFolder, loadSources } = useSessionLoad(
    selected,
    loaded => {
      setView(v => {
        const next = {
          ...v,
          sessions: loaded.length > 0 ? loaded.map(s => s.id) : v.sessions,
        };
        return withTable(
          next,
          loaded.length > 0 ? loaded : ([] as readonly ExploreSession[]),
        );
      });
      setFound(null);
    },
  );
  const data = useExploreData(sessions, selected, view, defs, plotId);
  // A frame column means the frames table, whatever a card started with.
  useEffect(() => {
    setView(v => withTable(v, sessions));
  }, [sessions]);
  const canRun =
    sessions.length > 0 && (scope === "all" || selected.length > 0);

  const select = (ids: readonly string[]): void => {
    setView(v => withTable({ ...v, sessions: ids }, sessions));
  };

  const updateView = (patch: Partial<ChartSpec>): void => {
    setView(v => withTable({ ...v, ...patch }, sessions));
  };

  const setSlot = (
    key: keyof Encoding,
    value: string | readonly string[],
  ): void => {
    setView(v => {
      const encode = { ...v.encode, [key]: value };
      let steps =
        key === "y" && v.steps.summarise !== undefined
          ? {
              ...v.steps,
              summarise: { ...v.steps.summarise, measure: value },
            }
          : v.steps;
      if (
        (key === "color" || key === "x") &&
        ["distribution", "histogram"].includes(shapeOf({ ...v, encode, steps }))
      ) {
        const col = typeof value === "string" ? value : "";
        const group =
          key === "color"
            ? col !== ""
              ? col
              : (steps.group ?? "")
            : (encode.color ?? "") === ""
              ? col
              : (steps.group ?? "");
        if (group !== "") steps = { ...steps, group };
      }
      return withTable({ ...v, encode, steps }, sessions);
    });
  };

  const applyView = (next: ChartSpec, keepSelection: boolean): void => {
    setPlotId("");
    setView(v =>
      withTable(
        keepSelection ? { ...next, sessions: v.sessions } : next,
        sessions,
      ),
    );
  };

  const applyForm = (f: ChartPreset): void => {
    applyView(specForPreset(f, view.sessions), true);
  };

  const updateDefs = (next: CustomDefs): void => {
    setDefs(next);
    saveDefs(next);
    setFound(null);
  };

  const togglePlot = (id: string): void => {
    setPlotId(p => (p === id ? "" : id));
  };

  const setScope = (next: DiscoveryScope): void => {
    setScopeState(next);
  };

  const toggleDrawer = (next: Drawer): void => {
    if (next === "suggest" && drawer !== "suggest") setPicker("findings");
    setDrawer(cur => (cur === next ? "" : next));
  };

  // Findings are computed when their drawer opens, when the picker switches
  // to the findings filter, and when the loaded or selected data changes.
  useEffect(() => {
    if (!canRun) return;
    const use = scope === "all" ? data.withCols : data.chosen;
    const { all, errors } = detectorsOf(defs);
    const d = discover(use, all);
    setFound({ ...d, errors: [...errors, ...d.errors] });
  }, [drawer, picker, scope, canRun, data.withCols, data.chosen, defs]);

  useEffect(() => {
    Reflect.set(window, "__explore", {
      view,
      data,
      found,
      selected,
      sessions,
      select,
      updateView,
      setSlot,
      applyView,
      applyForm,
    });
  });
  return {
    sessions,
    sources,
    busy,
    view,
    selected,
    defs,
    plotId,
    found,
    scope,
    drawer,
    picker,
    data,
    canRun,
    loadFolder,
    loadSources,
    select,
    updateView,
    setSlot,
    applyView,
    applyForm,
    updateDefs,
    togglePlot,
    setScope,
    toggleDrawer,
    setPicker,
  };
}
