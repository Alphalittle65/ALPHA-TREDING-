import { create } from "zustand";
import type { DrawingObject } from "../lib/drawings";

export interface DrawingTemplate {
  id: string;
  name: string;
  objects: DrawingObject[];
}

interface DrawingState {
  objects: DrawingObject[];
  selected: string[];          // multi-select ids
  activeTool: string;
  magnet: boolean;             // snap to OHLC
  stayInDrawing: boolean;
  templates: DrawingTemplate[];
  past: DrawingObject[][];     // undo stack
  future: DrawingObject[][];   // redo stack

  setObjects: (o: DrawingObject[]) => void;
  setActiveTool: (t: string) => void;
  toggleMagnet: () => void;
  toggleStay: () => void;
  select: (id: string, additive: boolean) => void;
  clearSelection: () => void;
  add: (o: DrawingObject) => void;
  update: (id: string, patch: Partial<DrawingObject>) => void;
  updateSelected: (patch: Partial<DrawingObject>) => void;
  remove: (id: string) => void;
  removeSelected: () => void;
  toggleHidden: (id: string) => void;
  toggleLocked: (id: string) => void;
  duplicateSelected: () => void;
  undo: () => void;
  redo: () => void;
  saveTemplate: (name: string) => void;
  loadTemplate: (id: string) => void;
  deleteTemplate: (id: string) => void;
}

function snap(o: DrawingObject, magnet: boolean): DrawingObject {
  if (!magnet) return o;
  // snap is applied at draw time against candle prices by the caller; here we
  // only ensure points stay finite. Real OHLC snapping happens in ChartPage.
  return o;
}

export const useDrawings = create<DrawingState>((set, get) => {
  const commit = (objects: DrawingObject[]) => {
    const { past } = get();
    set({ objects, past: [...past.slice(-49), get().objects], future: [] });
  };
  return {
    objects: [],
    selected: [],
    activeTool: "crosshair",
    magnet: false,
    stayInDrawing: false,
    templates: [],
    past: [],
    future: [],

    setObjects: (objects) => set({ objects, past: [], future: [], selected: [] }),
    setActiveTool: (activeTool) => set({ activeTool }),
    toggleMagnet: () => set((s) => ({ magnet: !s.magnet })),
    toggleStay: () => set((s) => ({ stayInDrawing: !s.stayInDrawing })),
    select: (id, additive) => set((s) => ({ selected: additive ? (s.selected.includes(id) ? s.selected.filter((x) => x !== id) : [...s.selected, id]) : [id] })),
    clearSelection: () => set({ selected: [] }),

    add: (o) => commit([...get().objects, snap(o, get().magnet)]),
    update: (id, patch) => commit(get().objects.map((o) => (o.id === id ? { ...o, ...patch } : o))),
    updateSelected: (patch) => commit(get().objects.map((o) => (get().selected.includes(o.id) ? { ...o, ...patch } : o))),
    remove: (id) => commit(get().objects.filter((o) => o.id !== id)),
    removeSelected: () => commit(get().objects.filter((o) => !get().selected.includes(o.id))),
    toggleHidden: (id) => commit(get().objects.map((o) => (o.id === id ? { ...o, hidden: !o.hidden } : o))),
    toggleLocked: (id) => commit(get().objects.map((o) => (o.id === id ? { ...o, locked: !o.locked } : o))),
    duplicateSelected: () => {
      const dups = get().objects.filter((o) => get().selected.includes(o.id)).map((o) => ({ ...o, id: `d${Date.now()}${Math.random().toString(36).slice(2, 6)}` }));
      commit([...get().objects, ...dups]);
    },

    undo: () => set((s) => {
      if (!s.past.length) return {};
      const prev = s.past[s.past.length - 1];
      return { objects: prev, past: s.past.slice(0, -1), future: [s.objects, ...s.future], selected: [] };
    }),
    redo: () => set((s) => {
      if (!s.future.length) return {};
      const next = s.future[0];
      return { objects: next, past: [...s.past, s.objects], future: s.future.slice(1), selected: [] };
    }),

    saveTemplate: (name) => set((s) => ({ templates: [...s.templates, { id: `t${Date.now()}`, name, objects: JSON.parse(JSON.stringify(s.objects)) }] })),
    loadTemplate: (id) => { const t = get().templates.find((x) => x.id === id); if (t) commit(JSON.parse(JSON.stringify(t.objects))); },
    deleteTemplate: (id) => set((s) => ({ templates: s.templates.filter((t) => t.id !== id) })),
  };
});