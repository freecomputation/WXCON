import { useState } from 'react';
import { BarChart3, Crosshair, X } from 'lucide-react';
import { useWxconStore } from '../../store/useWxconStore';
import { DETERMINISTIC_MODELS, type EnsembleModelId } from '../../types/app';
import type { AlignedForecastData, EnsembleQuantileBundle } from '../../types/weather';
import { formatCoord } from '../../utils/units';
import { ConvectiveChart } from './ConvectiveChart';
import { EnsembleChart } from './EnsembleChart';
import { ModelMatrix } from './ModelMatrix';
import { PrecipWindChart } from './PrecipWindChart';

interface WarRoomDrawerProps {
  forecast?: AlignedForecastData;
  forecastLoading: boolean;
  forecastError: boolean;
  ensemble?: EnsembleQuantileBundle;
  ensembleLoading: boolean;
}

const ENSEMBLE_OPTIONS: { id: EnsembleModelId; label: string }[] = [
  { id: 'ecmwf_ifs025_ensemble', label: 'ECMWF ENS' },
  { id: 'gfs_seamless', label: 'GFS ENS' },
  { id: 'icon_seamless', label: 'ICON EPS' },
];

export function WarRoomDrawer({
  forecast,
  forecastLoading,
  forecastError,
  ensemble,
  ensembleLoading,
}: WarRoomDrawerProps) {
  const [horizonHours, setHorizonHours] = useState<48 | 168>(48);

  const warRoomOpen = useWxconStore((s) => s.warRoomOpen);
  const target = useWxconStore((s) => s.target);
  const visibleModels = useWxconStore((s) => s.visibleModels);
  const ensembleModel = useWxconStore((s) => s.ensembleModel);

  const setWarRoomOpen = useWxconStore((s) => s.setWarRoomOpen);
  const toggleModel = useWxconStore((s) => s.toggleModel);
  const setEnsembleModel = useWxconStore((s) => s.setEnsembleModel);

  if (!warRoomOpen) return null;

  const activeHours = horizonHours === 48 ? 48 : 168;

  return (
    <aside className="absolute inset-y-0 right-0 z-20 flex h-full w-[92vw] max-w-[400px] shrink-0 flex-col border-l border-[#1C2733] bg-[#0B1016]/94 backdrop-blur-md lg:relative lg:w-[400px] xl:w-[420px]">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#1C2733] px-3 py-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 font-mono text-[10px] tracking-widest text-sky-400">
            <BarChart3 className="h-3.5 w-3.5" />
            <span>MULTI-MODEL WAR ROOM</span>
          </div>
          <div className="mt-0.5 flex items-center gap-1.5 font-mono text-[10px] text-slate-400 truncate">
            <Crosshair className="h-3 w-3 text-slate-500 shrink-0" />
            <span className="text-slate-200 font-medium truncate">{target.label}</span>
            <span className="text-slate-600">•</span>
            <span className="tabular-nums">{formatCoord(target.lat, target.lon)}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setWarRoomOpen(false)}
          className="rounded border border-[#1C2733] bg-[#06090D] p-1 text-slate-400 hover:text-slate-100"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Controls: Model Toggles + Ensemble Source + Horizon */}
      <div className="space-y-2 border-b border-[#1C2733] px-3 py-2">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap gap-1">
            {DETERMINISTIC_MODELS.map((m) => {
              const active = visibleModels[m.id];
              const available = forecast ? forecast.models[m.id]?.available : true;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => toggleModel(m.id)}
                  disabled={!available}
                  className={`flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10px] transition-colors ${
                    !available
                      ? 'border-[#15202B] bg-[#06090D] text-slate-700 cursor-not-allowed'
                      : active
                        ? 'border-[#2E4257] bg-[#131C26] text-slate-100'
                        : 'border-[#1C2733] bg-[#06090D] text-slate-500'
                  }`}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: available ? m.color : '#334155' }}
                  />
                  <span>{m.shortName}</span>
                </button>
              );
            })}
          </div>

          <div className="flex rounded border border-[#1C2733] bg-[#06090D] p-0.5 font-mono text-[9px]">
            <button
              type="button"
              onClick={() => setHorizonHours(48)}
              className={`rounded-sm px-1.5 py-0.5 ${
                activeHours === 48 ? 'bg-sky-500/20 text-sky-300' : 'text-slate-500'
              }`}
            >
              48H CAM
            </button>
            <button
              type="button"
              onClick={() => setHorizonHours(168)}
              className={`rounded-sm px-1.5 py-0.5 ${
                activeHours === 168 ? 'bg-sky-500/20 text-sky-300' : 'text-slate-500'
              }`}
            >
              7D SYNOPTIC
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 font-mono text-[9px]">
          <div className="flex items-center gap-1">
            <span className="text-slate-500">ENSEMBLE:</span>
            {ENSEMBLE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setEnsembleModel(opt.id)}
                className={`rounded border px-1.5 py-0.5 transition-colors ${
                  ensembleModel === opt.id
                    ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                    : 'border-[#1C2733] bg-[#06090D] text-slate-500 hover:text-slate-300'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <span className="text-slate-400 tabular-nums">
            {ensembleLoading
              ? 'LOADING...'
              : ensemble
                ? `SPREAD ${ensemble.divergenceIndex}/100`
                : '--'}
          </span>
        </div>
      </div>

      {/* Scrollable Charts & Matrix */}
      <div className="flex-1 space-y-2 overflow-y-auto p-2.5">
        {forecastLoading && (
          <div className="rounded border border-[#1C2733] bg-[#06090D] p-6 text-center font-mono text-[11px] text-sky-400">
            INGESTING MULTI-MODEL NWP GRIDS...
          </div>
        )}

        {forecastError && (
          <div className="rounded border border-rose-500/40 bg-rose-500/10 p-3 font-mono text-[11px] text-rose-300">
            Unable to fetch Open-Meteo deterministic forecast. Check network or custom endpoint in Settings.
          </div>
        )}

        {forecast && (
          <>
            <EnsembleChart forecast={forecast} ensemble={ensemble} maxHours={activeHours} />
            <ConvectiveChart forecast={forecast} maxHours={activeHours} />
            <PrecipWindChart forecast={forecast} ensemble={ensemble} maxHours={activeHours} />
            <ModelMatrix forecast={forecast} windowHours={activeHours} />
          </>
        )}
      </div>
    </aside>
  );
}
