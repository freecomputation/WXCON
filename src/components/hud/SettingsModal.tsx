import { useState } from 'react';
import { Server, ShieldCheck, X } from 'lucide-react';
import { useWxconStore } from '../../store/useWxconStore';

export function SettingsModal() {
  const open = useWxconStore((s) => s.settingsOpen);
  const openMeteoBaseUrl = useWxconStore((s) => s.openMeteoBaseUrl);
  const nwsProxyBaseUrl = useWxconStore((s) => s.nwsProxyBaseUrl);

  const setSettingsOpen = useWxconStore((s) => s.setSettingsOpen);
  const setCustomEndpoints = useWxconStore((s) => s.setCustomEndpoints);

  const [omDraft, setOmDraft] = useState(openMeteoBaseUrl);
  const [nwsDraft, setNwsDraft] = useState(nwsProxyBaseUrl);

  if (!open) return null;

  const handleSave = () => {
    setCustomEndpoints(omDraft.trim(), nwsDraft.trim());
    setSettingsOpen(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={() => setSettingsOpen(false)}
    >
      <div
        className="w-full max-w-lg rounded border border-[#2E4257] bg-[#0B1016] p-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between border-b border-[#1C2733] pb-2.5">
          <div className="flex items-center gap-2 font-mono text-xs font-bold tracking-wider text-slate-100">
            <Server className="h-4 w-4 text-sky-400" />
            WXCON // SYSTEM ENDPOINTS & LICENSE
          </div>
          <button
            type="button"
            onClick={() => setSettingsOpen(false)}
            className="text-slate-400 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="mb-1 block font-mono text-[10px] tracking-wider text-slate-400">
              SELF-HOSTED OPEN-METEO BASE URL (OPTIONAL)
            </label>
            <input
              type="url"
              value={omDraft}
              onChange={(e) => setOmDraft(e.target.value)}
              placeholder="Default: https://api.open-meteo.com"
              className="w-full rounded border border-[#1C2733] bg-[#06090D] px-2.5 py-1.5 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500/60 focus:outline-none"
            />
            <p className="mt-1 font-mono text-[10px] text-slate-500">
              Leave blank to use Open-Meteo public non-commercial endpoints (CC BY 4.0).
            </p>
          </div>

          <div>
            <label className="mb-1 block font-mono text-[10px] tracking-wider text-slate-400">
              NWS ALERTS RELAY BASE URL (OPTIONAL)
            </label>
            <input
              type="url"
              value={nwsDraft}
              onChange={(e) => setNwsDraft(e.target.value)}
              placeholder="Default: https://api.weather.gov"
              className="w-full rounded border border-[#1C2733] bg-[#06090D] px-2.5 py-1.5 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500/60 focus:outline-none"
            />
            <p className="mt-1 font-mono text-[10px] text-slate-500">
              Optional Cloudflare Worker / reverse proxy adding a custom User-Agent for NWS.
            </p>
          </div>

          <div className="rounded border border-[#1C2733] bg-[#06090D] p-3 font-mono text-[10px] leading-relaxed text-slate-400">
            <div className="mb-1 flex items-center gap-1.5 font-semibold text-emerald-400">
              <ShieldCheck className="h-3.5 w-3.5" />
              GNU AGPL-3.0 // OPEN SOURCE METEOROLOGY WORKSTATION
            </div>
            <div>• Basemap: OpenFreeMap (MIT) & OpenStreetMap contributors</div>
            <div>• Forecast & Ensemble NWP: Open-Meteo (CC BY 4.0)</div>
            <div>• Radar & Warnings: Iowa Environmental Mesonet (IEM) & NOAA/NWS</div>
          </div>
        </div>

        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setSettingsOpen(false)}
            className="rounded border border-[#1C2733] bg-[#06090D] px-3 py-1.5 font-mono text-[11px] text-slate-400 hover:text-slate-200"
          >
            CANCEL
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="rounded border border-sky-500/50 bg-sky-500/20 px-3 py-1.5 font-mono text-[11px] font-semibold text-sky-300 hover:bg-sky-500/30"
          >
            APPLY ENDPOINTS
          </button>
        </div>
      </div>
    </div>
  );
}
