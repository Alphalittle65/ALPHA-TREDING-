import { useDrawings } from "../store/drawings";

export default function ObjectTree({ onClose }: { onClose: () => void }) {
  const { objects, selected, select, remove, toggleHidden, toggleLocked, duplicateSelected, removeSelected } = useDrawings();
  const sel = selected.length > 0;
  return (
    <div className="flex h-full w-60 flex-col border-l border-bg-line bg-bg-panel">
      <div className="flex items-center justify-between border-b border-bg-line p-2">
        <span className="text-sm font-semibold text-white">Object Tree</span>
        <button onClick={onClose} className="btn btn-ghost">✕</button>
      </div>
      <div className="flex gap-1 border-b border-bg-line p-1 text-[10px]">
        <button disabled={!sel} onClick={duplicateSelected} className="btn btn-outline flex-1 py-0.5 disabled:opacity-40">Duplicate</button>
        <button disabled={!sel} onClick={removeSelected} className="btn btn-outline flex-1 py-0.5 text-down disabled:opacity-40">Delete</button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-1">
        {objects.length === 0 && <div className="p-3 text-center text-xs text-slate-500">No drawings yet</div>}
        {objects.map((o) => (
          <div key={o.id} className={`group flex items-center gap-1 rounded px-2 py-1 text-xs ${selected.includes(o.id) ? "bg-accent-violet/20 text-accent-violet" : "text-slate-300 hover:bg-bg-elevated"}`}>
            <button onClick={(e) => select(o.id, e.ctrlKey || e.metaKey)} className="flex-1 truncate text-left">
              <span className="mr-1 text-slate-500">{o.kind}</span>{o.style.text || o.tool}
            </button>
            <button onClick={() => toggleHidden(o.id)} className="text-slate-500 hover:text-slate-200" title={o.hidden ? "Show" : "Hide"}>{o.hidden ? "🚫" : "👁"}</button>
            <button onClick={() => toggleLocked(o.id)} className="text-slate-500 hover:text-slate-200" title={o.locked ? "Unlock" : "Lock"}>{o.locked ? "🔒" : "🔓"}</button>
            <button onClick={() => remove(o.id)} className="hidden text-down group-hover:block" title="Delete">×</button>
          </div>
        ))}
      </div>
    </div>
  );
}