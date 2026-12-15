import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Compass,
  Grid,
  Layers,
  Radar,
  Shield,
  Wind,
} from 'lucide-react';
import { classifyNwsAlert, getGeometryBounds } from '../../engine/geoMatch';
import type { WxconEvaluation } from '../../engine/wxconLevel';
import { useWxconStore } from '../../store/useWxconStore';
import type { LayerVisibility } from '../../types/app';
import type { NwsAlertCollection, NwsAlertFeature } from '../../types/weather';

interface LayerSidebarProps {
  evaluation: WxconEvaluation;
  alertsData?: NwsAlertCollection;
  alertsLoading: boolean;
  alertsError: boolean;
  divergenceIndex?: number;
  nwpGridCount: number;
  nwpGridLoading: boolean;
}

export function LayerSidebar({
  evaluation,
  alertsData,
  alertsLoading,
  alertsError,
  divergenceIndex,
  nwpGridCount,
  nwpGridLoading,
}: LayerSidebarProps) {
  const [alertFilter, setAlertFilter] = useState<'all' | 'severe'>('severe');

  const sidebarOpen = useWxconStore((s) => s.sidebarOpen);
  const layers = useWxconStore((s) => s.layers);
  const radarOpacity = useWxconStore((s) => s.radarOpacity);

  const toggleLayer = useWxconStore((s) => s.toggleLayer);
  const setRadarOpacity = useWxconStore((s) => s.setRadarOpacity);
  const setSelectedAlert = useWxconStore((s) => s.setSelectedAlert);
  const setViewport = useWxconStore((s) => s.setViewport);
  const setTarget = useWxconStore((s) => s.setTarget);

  const sortedAlerts = useMemo(() => {
    const features = alertsData?.features ?? [];
    const ranked = features
      .map((feature) => ({
        feature,
        cat: classifyNwsAlert(feature),
      }))
      .filter((item) =>
        alertFilter === 'severe'
          ? item.cat.tier === 'emergency' ||
            item.cat.tier === 'warning' ||
            item.cat.tier === 'watch'
          : true,
      )
      .sort((a, b) => b.cat.priority - a.cat.priority);
    return ranked;
  }, [alertsData, alertFilter]);

  if (!sidebarOpen) return null;

  const layerItems: {
    key: keyof LayerVisibility;
    label: string;
    sub: string;
    icon: typeof Radar;
  }[] = [
    {
      key: 'radar',
      label: 'NEXRAD N0Q RADAR',
      sub: 'IEM CONUS 50m loop',
      icon: Radar,
    },
    {
      key: 'alerts',
      label: 'NWS CAP POLYGONS',
      sub: `${alertsData?.features.length ?? 0} active bulletins`,
      icon: AlertTriangle,
    },
    {
      key: 'nwpWindGrid',
      label: 'NWP WIND VECTORS',
      sub: nwpGridLoading
        ? 'Sampling viewport grid...'
        : layers.nwpWindGrid
          ? `${nwpGridCount} surface vectors`
          : 'Viewport 30-pt sample',
      icon: Wind,
    },
    {
      key: 'graticule',
      label: 'LAT/LON GRATICULE',
      sub: 'Adaptive tactical grid',
      icon: Grid,
    },
  ];

  const handleJumpToAlert = (feature: NwsAlertFeature) => {
    setSelectedAlert(feature);
    const bounds = getGeometryBounds(feature.geometry);
    if (bounds) {
      const centerLon = (bounds[0] + bounds[2]) / 2;
      const centerLat = (bounds[1] + bounds[3]) / 2;
      setTarget(
        {
          lat: centerLat,
          lon: centerLon,
          label: feature.properties.event.toUpperCase(),
        },
        false,
      );
      setViewport({ lat: centerLat, lon: centerLon, zoom: 7.2 });
    }
  };

  return (
    <aside className="absolute inset-y-0 left-0 z-20 flex h-full w-64 shrink-0 flex-col border-r border-[#1C2733] bg-[#0B1016]/94 backdrop-blur-md lg:relative lg:w-68">
      {/* Section 1: Layer Matrix */}
      <div className="border-b border-[#1C2733] p-3">
        <div className="mb-2 flex items-center justify-between font-mono text-[10px] tracking-widest text-slate-400">
          <span className="flex items-center gap-1.5">
            <Layers className="h-3 w-3 text-sky-400" />
            LAYER MATRIX
          </span>
          <span className="text-slate-600">AGPL-3.0</span>
        </div>

        <div className="space-y-1.5">
          {layerItems.map(({ key, label, sub, icon: Icon }) => {
            const active = layers[key];
            return (
              <button
                key={key}
                type="button"
                onClick={() => toggleLayer(key)}
                className={`flex w-full items-center justify-between rounded border px-2.5 py-1.5 text-left transition-colors ${
                  active
                    ? 'border-sky-500/40 bg-sky-500/10 text-slate-100'
                    : 'border-[#1C2733] bg-[#06090D]/80 text-slate-400 hover:border-[#2E4257]'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Icon
                    className={`h-3.5 w-3.5 shrink-0 ${
                      active ? 'text-sky-400' : 'text-slate-500'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="font-mono text-[11px] font-medium truncate">{label}</div>
                    <div className="font-mono text-[9px] text-slate-500 truncate">{sub}</div>
                  </div>
                </div>
                <span
                  className={`ml-2 rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold ${
                    active
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-slate-800/80 text-slate-500'
                  }`}
                >
                  {active ? 'ON' : 'OFF'}
                </span>
              </button>
            );
          })}
        </div>

        {layers.radar && (
          <div className="mt-2.5 flex items-center justify-between gap-2 px-0.5 font-mono text-[10px] text-slate-400">
            <span>RADAR OPACITY</span>
            <input
              type="range"
              min={0.2}
              max={1}
              step={0.05}
              value={radarOpacity}
              onChange={(e) => setRadarOpacity(Number.parseFloat(e.target.value))}
              className="h-1 w-24 accent-sky-400 cursor-pointer"
            />
            <span className="w-8 text-right tabular-nums text-sky-300">
              {Math.round(radarOpacity * 100)}%
            </span>
          </div>
        )}
      </div>

      {/* Section 2: Target Telemetry & Threat Triggers */}
      <div className="border-b border-[#1C2733] p-3">
        <div className="mb-1.5 flex items-center justify-between font-mono text-[10px] tracking-widest text-slate-400">
          <span className="flex items-center gap-1.5">
            <Shield className="h-3 w-3" style={{ color: evaluation.color }} />
            THREAT ASSESSMENT
          </span>
          {typeof divergenceIndex === 'number' && (
            <span className="text-slate-400 tabular-nums">
              DIV{' '}
              <span
                className={
                  divergenceIndex >= 55
                    ? 'text-amber-300 font-semibold'
                    : 'text-emerald-300'
                }
              >
                {divergenceIndex}/100
              </span>
            </span>
          )}
        </div>

        <ul className="space-y-1">
          {evaluation.reasons.slice(0, 3).map((reason) => (
            <li
              key={reason}
              className="rounded border border-[#1C2733] bg-[#06090D] px-2 py-1 font-mono text-[10px] leading-snug text-slate-300"
            >
              {reason}
            </li>
          ))}
        </ul>
      </div>

      {/* Section 3: Active NWS Watch/Warning Feed */}
      <div className="flex min-h-0 flex-1 flex-col p-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="flex items-center gap-1.5 font-mono text-[10px] tracking-widest text-slate-400">
            <Compass className="h-3 w-3 text-amber-400" />
            NWS WATCHES / WARN ({sortedAlerts.length})
          </span>
          <div className="flex rounded border border-[#1C2733] bg-[#06090D] p-0.5 font-mono text-[9px]">
            <button
              type="button"
              onClick={() => setAlertFilter('severe')}
              className={`px-1.5 py-0.5 rounded-sm ${
                alertFilter === 'severe' ? 'bg-amber-500/20 text-amber-300' : 'text-slate-500'
              }`}
            >
              SVR+
            </button>
            <button
              type="button"
              onClick={() => setAlertFilter('all')}
              className={`px-1.5 py-0.5 rounded-sm ${
                alertFilter === 'all' ? 'bg-sky-500/20 text-sky-300' : 'text-slate-500'
              }`}
            >
              ALL
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-1.5 overflow-y-auto pr-1">
          {alertsLoading && (
            <div className="font-mono text-[10px] text-slate-500 py-4 text-center">
              POLLING API.WEATHER.GOV...
            </div>
          )}
          {alertsError && (
            <div className="rounded border border-rose-500/40 bg-rose-500/10 p-2 font-mono text-[10px] text-rose-300">
              NWS feed unreachable or rate-limited. Configure optional relay in Settings.
            </div>
          )}
          {!alertsLoading && !alertsError && sortedAlerts.length === 0 && (
            <div className="rounded border border-[#1C2733] bg-[#06090D] p-2.5 font-mono text-[10px] text-slate-500 text-center">
              NO MATCHING ACTIVE DISPATCHES
            </div>
          )}
          {sortedAlerts.slice(0, 60).map(({ feature, cat }) => (
            <button
              key={feature.id}
              type="button"
              onClick={() => handleJumpToAlert(feature)}
              className="w-full rounded border border-[#1C2733] bg-[#06090D]/90 p-2 text-left hover:border-[#2E4257] transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="font-mono text-[10px] font-semibold uppercase truncate"
                  style={{ color: cat.color }}
                >
                  {feature.properties.event}
                </span>
                <span className="font-mono text-[9px] text-slate-500 shrink-0">
                  {feature.properties.severity}
                </span>
              </div>
              <div className="mt-0.5 text-[10px] text-slate-400 line-clamp-2">
                {feature.properties.areaDesc}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Footer Attribution */}
      <div className="border-t border-[#1C2733] px-3 py-2 font-mono text-[9px] text-slate-500">
        DATA: Open-Meteo (CC BY 4.0) • NOAA/NWS • IEM NEXRAD
      </div>
    </aside>
  );
}
