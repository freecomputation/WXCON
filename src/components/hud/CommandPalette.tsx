import { useEffect, useMemo, useState } from 'react';
import { Command, Crosshair, MapPin, Search, SlidersHorizontal, X } from 'lucide-react';
import { searchLocations } from '../../api/openMeteo';
import { useWxconStore } from '../../store/useWxconStore';
import type { GeocodeResult } from '../../types/weather';

const TACTICAL_PRESETS = [
  { label: 'KTLX // NORMAN, OK (NSSL)', lat: 35.2226, lon: -97.4395 },
  { label: 'KAMA // AMARILLO, TX (DRYLINE)', lat: 35.222, lon: -101.8313 },
  { label: 'KORD // CHICAGO, IL (GREAT LAKES)', lat: 41.9742, lon: -87.9073 },
  { label: 'KDEN // DENVER, CO (FRONT RANGE)', lat: 39.8561, lon: -104.6737 },
  { label: 'KMIA // MIAMI, FL (TROPICAL OPS)', lat: 25.7959, lon: -80.287 },
  { label: 'KSEA // SEATTLE, WA (PACIFIC NW)', lat: 47.4502, lon: -122.3088 },
  { label: 'EGLL // LONDON, UK (ECMWF SECTOR)', lat: 51.47, lon: -0.4543 },
];

function parseDirectCoord(input: string): { lat: number; lon: number } | null {
  const match = input
    .trim()
    .match(/^(-?\d+(?:\.\d+)?)\s*[,\s]\s*(-?\d+(?:\.\d+)?)$/);
  if (!match) return null;
  const lat = Number.parseFloat(match[1]);
  const lon = Number.parseFloat(match[2]);
  if (lat >= -85 && lat <= 85 && lon >= -180 && lon <= 180) {
    return { lat, lon };
  }
  return null;
}

export function CommandPalette() {
  const open = useWxconStore((s) => s.commandPaletteOpen);
  const setOpen = useWxconStore((s) => s.setCommandPaletteOpen);
  const setTarget = useWxconStore((s) => s.setTarget);
  const toggleLayer = useWxconStore((s) => s.toggleLayer);
  const setUnits = useWxconStore((s) => s.setUnits);

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GeocodeResult[]>([]);
  const [loading, setLoading] = useState(false);

  // Global Cmd+K / '/' shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(!useWxconStore.getState().commandPaletteOpen);
      } else if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        setOpen(true);
      } else if (e.key === 'Escape' && useWxconStore.getState().commandPaletteOpen) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setOpen]);

  const directCoord = useMemo(() => parseDirectCoord(query), [query]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (trimmed.length < 2 || directCoord) {
      setResults([]);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        setLoading(true);
        const hits = await searchLocations(trimmed, controller.signal);
        setResults(hits);
      } catch {
        if (!controller.signal.aborted) setResults([]);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 260);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [query, open, directCoord]);

  if (!open) return null;

  const selectCoord = (lat: number, lon: number, label: string) => {
    setTarget({ lat, lon, label }, true);
    setOpen(false);
    setQuery('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 pt-20 p-4 backdrop-blur-sm"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded border border-[#2E4257] bg-[#0B1016] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-[#1C2733] px-3.5 py-2.5">
          <Search className="h-4 w-4 text-sky-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search city, ICAO sector, or enter lat, lon (e.g. 35.22, -97.44)..."
            className="w-full bg-transparent font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="text-slate-500 hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-2 space-y-2">
          {directCoord && (
            <button
              type="button"
              onClick={() =>
                selectCoord(
                  directCoord.lat,
                  directCoord.lon,
                  `COORD ${directCoord.lat.toFixed(2)}, ${directCoord.lon.toFixed(2)}`,
                )
              }
              className="flex w-full items-center justify-between rounded border border-sky-500/40 bg-sky-500/15 px-3 py-2 text-left font-mono text-xs text-sky-200"
            >
              <span className="flex items-center gap-2">
                <Crosshair className="h-3.5 w-3.5 text-sky-400" />
                LOCK DIRECT COORDINATE: {directCoord.lat.toFixed(4)}, {directCoord.lon.toFixed(4)}
              </span>
              <span className="text-[10px] text-sky-400">ENTER</span>
            </button>
          )}

          {loading && (
            <div className="px-3 py-2 font-mono text-[11px] text-slate-500">
              QUERYING GEOCODING INDEX...
            </div>
          )}

          {results.length > 0 && (
            <div>
              <div className="px-2 py-1 font-mono text-[9px] tracking-widest text-slate-500">
                GEOCODING TARGETS
              </div>
              {results.map((r) => {
                const label = [r.name, r.admin1, r.countryCode].filter(Boolean).join(', ');
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => selectCoord(r.latitude, r.longitude, label.toUpperCase())}
                    className="flex w-full items-center justify-between rounded px-2.5 py-1.5 text-left font-mono text-xs text-slate-200 hover:bg-[#131C26]"
                  >
                    <span className="flex items-center gap-2 truncate">
                      <MapPin className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                      <span className="truncate">{label}</span>
                    </span>
                    <span className="ml-2 text-[10px] text-slate-500 tabular-nums shrink-0">
                      {r.latitude.toFixed(2)}, {r.longitude.toFixed(2)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <div>
            <div className="px-2 py-1 font-mono text-[9px] tracking-widest text-slate-500">
              TACTICAL PRESET SECTORS
            </div>
            {TACTICAL_PRESETS.filter((p) =>
              query.trim() ? p.label.toLowerCase().includes(query.trim().toLowerCase()) : true,
            ).map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => selectCoord(preset.lat, preset.lon, preset.label)}
                className="flex w-full items-center justify-between rounded px-2.5 py-1.5 text-left font-mono text-xs text-slate-300 hover:bg-[#131C26]"
              >
                <span className="flex items-center gap-2">
                  <Command className="h-3 w-3 text-emerald-400" />
                  {preset.label}
                </span>
                <span className="text-[10px] text-slate-500 tabular-nums">
                  {preset.lat.toFixed(2)}, {preset.lon.toFixed(2)}
                </span>
              </button>
            ))}
          </div>

          <div>
            <div className="px-2 py-1 font-mono text-[9px] tracking-widest text-slate-500">
              QUICK SYSTEM ACTIONS
            </div>
            <div className="grid grid-cols-2 gap-1 px-1">
              <button
                type="button"
                onClick={() => {
                  toggleLayer('radar');
                  setOpen(false);
                }}
                className="flex items-center gap-2 rounded border border-[#1C2733] bg-[#06090D] px-2.5 py-1.5 font-mono text-[11px] text-slate-300 hover:border-sky-500/50"
              >
                <SlidersHorizontal className="h-3 w-3 text-sky-400" />
                TOGGLE RADAR
              </button>
              <button
                type="button"
                onClick={() => {
                  toggleLayer('nwpWindGrid');
                  setOpen(false);
                }}
                className="flex items-center gap-2 rounded border border-[#1C2733] bg-[#06090D] px-2.5 py-1.5 font-mono text-[11px] text-slate-300 hover:border-sky-500/50"
              >
                <SlidersHorizontal className="h-3 w-3 text-emerald-400" />
                TOGGLE WIND VECTORS
              </button>
              <button
                type="button"
                onClick={() => {
                  setUnits('us');
                  setOpen(false);
                }}
                className="flex items-center gap-2 rounded border border-[#1C2733] bg-[#06090D] px-2.5 py-1.5 font-mono text-[11px] text-slate-300 hover:border-sky-500/50"
              >
                UNITS: US IMPERIAL
              </button>
              <button
                type="button"
                onClick={() => {
                  setUnits('met');
                  setOpen(false);
                }}
                className="flex items-center gap-2 rounded border border-[#1C2733] bg-[#06090D] px-2.5 py-1.5 font-mono text-[11px] text-slate-300 hover:border-sky-500/50"
              >
                UNITS: MET HYBRID (°C/kt)
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
