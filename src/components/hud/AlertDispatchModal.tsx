import { Crosshair, X } from 'lucide-react';
import { classifyNwsAlert, getGeometryBounds } from '../../engine/geoMatch';
import { useWxconStore } from '../../store/useWxconStore';
import { formatUtcTimestamp } from '../../utils/units';

export function AlertDispatchModal() {
  const selectedAlert = useWxconStore((s) => s.selectedAlert);
  const setSelectedAlert = useWxconStore((s) => s.setSelectedAlert);
  const setTarget = useWxconStore((s) => s.setTarget);

  if (!selectedAlert) return null;

  const { properties, geometry } = selectedAlert;
  const cat = classifyNwsAlert(selectedAlert);

  const handleLockCenter = () => {
    const bounds = getGeometryBounds(geometry);
    if (!bounds) return;
    const lat = (bounds[1] + bounds[3]) / 2;
    const lon = (bounds[0] + bounds[2]) / 2;
    setTarget({ lat, lon, label: properties.event.toUpperCase() }, true);
    setSelectedAlert(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={() => setSelectedAlert(null)}
    >
      <div
        className="flex max-h-[82vh] w-full max-w-2xl flex-col rounded border bg-[#0B1016] shadow-2xl"
        style={{ borderColor: `${cat.color}66` }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center justify-between border-b px-4 py-3"
          style={{
            borderColor: '#1C2733',
            backgroundColor: `${cat.color}14`,
          }}
        >
          <div className="min-w-0">
            <div className="font-mono text-[10px] tracking-widest text-slate-400">
              NWS CAP INTEL DISPATCH // {properties.senderName}
            </div>
            <h2
              className="font-mono text-sm font-bold uppercase tracking-wide"
              style={{ color: cat.color }}
            >
              {properties.event}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setSelectedAlert(null)}
            className="rounded border border-[#1C2733] bg-[#06090D] p-1.5 text-slate-400 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 border-b border-[#1C2733] bg-[#06090D] px-4 py-2.5 font-mono text-[10px] sm:grid-cols-4">
          <div>
            <span className="text-slate-500">SEVERITY</span>
            <div className="text-slate-200 font-semibold">{properties.severity}</div>
          </div>
          <div>
            <span className="text-slate-500">URGENCY</span>
            <div className="text-slate-200 font-semibold">{properties.urgency}</div>
          </div>
          <div>
            <span className="text-slate-500">CERTAINTY</span>
            <div className="text-slate-200 font-semibold">{properties.certainty}</div>
          </div>
          <div>
            <span className="text-slate-500">EXPIRES</span>
            <div className="text-amber-300 font-semibold">
              {formatUtcTimestamp(properties.expires)}
            </div>
          </div>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {properties.headline && (
            <div className="rounded border border-[#1C2733] bg-[#06090D] p-3 font-mono text-xs font-medium text-slate-100">
              {properties.headline}
            </div>
          )}

          <div>
            <div className="mb-1 font-mono text-[10px] tracking-wider text-slate-500">
              AFFECTED AREAS
            </div>
            <p className="text-xs text-slate-300">{properties.areaDesc}</p>
          </div>

          <div>
            <div className="mb-1 font-mono text-[10px] tracking-wider text-slate-500">
              BULLETIN TEXT
            </div>
            <pre className="whitespace-pre-wrap rounded border border-[#1C2733] bg-[#06090D] p-3 font-mono text-[11px] leading-relaxed text-slate-300">
              {properties.description}
            </pre>
          </div>

          {properties.instruction && (
            <div>
              <div className="mb-1 font-mono text-[10px] tracking-wider text-amber-400">
                PRECAUTIONARY / ACTION DIRECTIVE
              </div>
              <pre className="whitespace-pre-wrap rounded border border-amber-500/30 bg-amber-500/5 p-3 font-mono text-[11px] leading-relaxed text-amber-200">
                {properties.instruction}
              </pre>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[#1C2733] px-4 py-2.5">
          <span className="font-mono text-[10px] text-slate-500">
            ISSUED: {formatUtcTimestamp(properties.sent)}
          </span>
          {geometry && (
            <button
              type="button"
              onClick={handleLockCenter}
              className="flex items-center gap-1.5 rounded border border-sky-500/50 bg-sky-500/15 px-3 py-1.5 font-mono text-[11px] font-semibold text-sky-300 hover:bg-sky-500/25"
            >
              <Crosshair className="h-3.5 w-3.5" />
              LOCK TARGET TO POLYGON CENTER
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
