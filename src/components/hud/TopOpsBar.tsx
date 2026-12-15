import { useEffect, useState } from 'react';
import {
  Activity,
  PanelLeft,
  PanelRight,
  Search,
  Settings,
  ShieldAlert,
} from 'lucide-react';
import type { WxconEvaluation } from '../../engine/wxconLevel';
import { useWxconStore } from '../../store/useWxconStore';
import type { UnitPreset } from '../../types/app';
import { formatCoord } from '../../utils/units';

interface TopOpsBarProps {
  evaluation: WxconEvaluation;
  elevationM?: number | null;
  hrrrAvailable: boolean;
}

function formatLiveZulu(): string {
  const d = new Date();
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  const h = String(d.getUTCHours()).padStart(2, '0');
  const min = String(d.getUTCMinutes()).padStart(2, '0');
  const s = String(d.getUTCSeconds()).padStart(2, '0');
  return `${y}-${m}-${day} ${h}:${min}:${s}Z`;
}

export function TopOpsBar({ evaluation, elevationM, hrrrAvailable }: TopOpsBarProps) {
  const [zuluClock, setZuluClock] = useState(formatLiveZulu);

  const target = useWxconStore((s) => s.target);
  const units = useWxconStore((s) => s.units);
  const sidebarOpen = useWxconStore((s) => s.sidebarOpen);
  const warRoomOpen = useWxconStore((s) => s.warRoomOpen);

  const setUnits = useWxconStore((s) => s.setUnits);
  const setSidebarOpen = useWxconStore((s) => s.setSidebarOpen);
  const setWarRoomOpen = useWxconStore((s) => s.setWarRoomOpen);
  const setCommandPaletteOpen = useWxconStore((s) => s.setCommandPaletteOpen);
  const setSettingsOpen = useWxconStore((s) => s.setSettingsOpen);

  useEffect(() => {
    const id = window.setInterval(() => setZuluClock(formatLiveZulu()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const unitOptions: { id: UnitPreset; label: string }[] = [
    { id: 'us', label: 'US' },
    { id: 'met', label: 'MET' },
    { id: 'si', label: 'SI' },
  ];

  const elevFt =
    typeof elevationM === 'number' ? `${Math.round(elevationM * 3.28084)} ft` : null;

  return (
    <header className="z-30 flex h-11 shrink-0 items-center justify-between gap-3 border-b border-[#1C2733] bg-[#0B1016]/95 px-3 backdrop-blur-md">
      {/* Left: Brand + Live WXCON Threat Tier */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={() => setSidebarOpen(!sidebarOpen)}
          title="Toggle Layer & Watch Rail"
          className="flex h-7 w-7 items-center justify-center rounded border border-[#1C2733] bg-[#06090D] text-slate-400 hover:border-sky-500/50 hover:text-sky-300 transition-colors"
        >
          <PanelLeft className="h-3.5 w-3.5" />
        </button>

        <div className="flex items-center gap-2 font-mono shrink-0">
          <span className="text-xs font-bold tracking-[0.2em] text-slate-100 whitespace-nowrap">
            WXCON
          </span>
          <span className="text-[10px] text-slate-500 hidden sm:inline">//</span>
          <div
            className="flex items-center gap-1.5 whitespace-nowrap rounded border px-2 py-0.5 text-[11px] font-semibold tracking-wider shrink-0"
            style={{
              borderColor: `${evaluation.color}66`,
              backgroundColor: `${evaluation.color}18`,
              color: evaluation.color,
            }}
            title={evaluation.reasons.join(' • ')}
          >
            <span
              className="h-1.5 w-1.5 rounded-full animate-pulse shrink-0"
              style={{ backgroundColor: evaluation.color }}
            />
            <span>WXCON-{evaluation.level}</span>
            <span className="hidden md:inline opacity-90">{evaluation.label}</span>
          </div>
        </div>

        {/* Target Lock Telemetry */}
        <div className="hidden lg:flex items-center gap-2 border-l border-[#1C2733] pl-3 font-mono text-[11px] text-slate-300 min-w-0">
          <ShieldAlert className="h-3.5 w-3.5 text-sky-400 shrink-0" />
          <span className="text-sky-300 font-medium truncate max-w-[170px] xl:max-w-[220px]">
            {target.label}
          </span>
          <span className="text-slate-500 shrink-0">|</span>
          <span className="text-slate-400 tabular-nums whitespace-nowrap shrink-0">
            {formatCoord(target.lat, target.lon)}
          </span>
          {elevFt && (
            <span className="hidden 2xl:inline text-slate-400 tabular-nums whitespace-nowrap shrink-0">
              • ELV {units === 'us' ? elevFt : `${Math.round(elevationM!)} m`}
            </span>
          )}
        </div>
      </div>

      {/* Right: Search, Model Scope, Units, Zulu Clock, War Room Toggle */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          className="flex items-center gap-2 rounded border border-[#1C2733] bg-[#06090D] px-2.5 py-1 font-mono text-[11px] text-slate-400 hover:border-sky-500/50 hover:text-slate-200 transition-colors"
        >
          <Search className="h-3 w-3 text-sky-400" />
          <span className="hidden sm:inline">LOCATE / CMD</span>
          <kbd className="rounded bg-[#131C26] px-1 py-0.5 text-[9px] text-slate-400 border border-[#1C2733]">
            ⌘K
          </kbd>
        </button>

        <div className="hidden xl:flex items-center gap-1.5 rounded border border-[#1C2733] bg-[#06090D] px-2 py-1 font-mono text-[10px]">
          <Activity className="h-3 w-3 text-emerald-400" />
          <span className="text-slate-400">NWP:</span>
          <span className={hrrrAvailable ? 'text-sky-300' : 'text-amber-300'}>
            {hrrrAvailable ? 'HRRR+ECMWF+GFS+ICON' : 'ECMWF+GFS+ICON'}
          </span>
        </div>

        {/* Unit Selector */}
        <div
          className="flex items-center rounded border border-[#1C2733] bg-[#06090D] p-0.5 font-mono text-[10px]"
          role="group"
          aria-label="Unit preset"
        >
          {unitOptions.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setUnits(opt.id)}
              className={`rounded-sm px-1.5 py-0.5 transition-colors ${
                units === opt.id
                  ? 'bg-sky-500/20 text-sky-300 font-semibold'
                  : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Live Zulu Clock */}
        <div className="hidden md:flex items-center rounded border border-[#1C2733] bg-[#06090D] px-2 py-1 font-mono text-[11px] text-emerald-400 tabular-nums">
          {zuluClock}
        </div>

        <button
          type="button"
          onClick={() => setWarRoomOpen(!warRoomOpen)}
          title="Toggle Multi-Model War Room"
          className={`flex items-center gap-1.5 rounded border px-2 py-1 font-mono text-[11px] transition-colors ${
            warRoomOpen
              ? 'border-sky-500/50 bg-sky-500/15 text-sky-300'
              : 'border-[#1C2733] bg-[#06090D] text-slate-400 hover:text-slate-200'
          }`}
        >
          <PanelRight className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">WAR ROOM</span>
        </button>

        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          title="System Endpoints & AGPL-3.0 License"
          className="flex h-7 w-7 items-center justify-center rounded border border-[#1C2733] bg-[#06090D] text-slate-400 hover:border-sky-500/50 hover:text-sky-300 transition-colors"
        >
          <Settings className="h-3.5 w-3.5" />
        </button>
      </div>
    </header>
  );
}
