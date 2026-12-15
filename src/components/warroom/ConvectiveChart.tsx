import { useMemo } from 'react';
import { useWxconStore } from '../../store/useWxconStore';
import { DETERMINISTIC_MODELS } from '../../types/app';
import type { AlignedForecastData } from '../../types/weather';
import { convertWindFromKmh, getUnitSpec } from '../../utils/units';
import {
  buildPolylinePath,
  computeRange,
  DEFAULT_CHART_DIMS,
  formatChartTickTime,
  indexFromPointerX,
  xForIndex,
  yForValue,
} from './chartUtils';

interface ConvectiveChartProps {
  forecast: AlignedForecastData;
  maxHours: number;
}

export function ConvectiveChart({ forecast, maxHours }: ConvectiveChartProps) {
  const units = useWxconStore((s) => s.units);
  const visibleModels = useWxconStore((s) => s.visibleModels);
  const hoveredHourIndex = useWxconStore((s) => s.hoveredHourIndex);
  const setHoveredHourIndex = useWxconStore((s) => s.setHoveredHourIndex);

  const unitSpec = getUnitSpec(units);
  const dims = DEFAULT_CHART_DIMS;
  const times = useMemo(() => forecast.times.slice(0, maxHours), [forecast.times, maxHours]);
  const count = times.length;

  const capeSeries = useMemo(() => {
    return DETERMINISTIC_MODELS.filter(
      (m) => visibleModels[m.id] && forecast.models[m.id]?.available,
    ).map((meta) => ({
      meta,
      vals: forecast.models[meta.id].points.slice(0, maxHours).map((p) => p.capeJkg),
    }));
  }, [forecast, visibleModels, maxHours]);

  // Pick primary available model for 500 hPa jet overlay (prefer HRRR -> ECMWF -> GFS -> ICON)
  const wind500Series = useMemo(() => {
    const candidate = DETERMINISTIC_MODELS.find(
      (m) => visibleModels[m.id] && forecast.models[m.id]?.available,
    );
    if (!candidate) return [];
    return forecast.models[candidate.id].points
      .slice(0, maxHours)
      .map((p) => convertWindFromKmh(p.wind500Kmh, units));
  }, [forecast, visibleModels, maxHours, units]);

  const [minCape, maxCape] = useMemo(() => {
    const [, rawMax] = computeRange(
      capeSeries.map((s) => s.vals),
      { forceMinZero: true, minSpan: 500 },
    );
    return [0, Math.max(500, rawMax)];
  }, [capeSeries]);

  const [, maxJet] = useMemo(() => {
    return computeRange([wind500Series], {
      forceMinZero: true,
      minSpan: units === 'si' ? 30 : 60,
    });
  }, [wind500Series, units]);

  const activeIdx =
    hoveredHourIndex !== null && hoveredHourIndex < count ? hoveredHourIndex : 0;

  const yTicks = [0, maxCape / 2, maxCape];

  return (
    <div className="rounded border border-[#1C2733] bg-[#06090D] p-2">
      <div className="mb-1 flex items-center justify-between font-mono text-[10px]">
        <span className="font-semibold tracking-wider text-slate-300">
          CAPE (J/kg) & 500hPa JET ({unitSpec.windUnit})
        </span>
        <span className="text-slate-500 tabular-nums">
          {times[activeIdx] ? formatChartTickTime(times[activeIdx]) : '--'}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${dims.width} ${dims.height}`}
        className="w-full select-none overflow-visible"
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          setHoveredHourIndex(indexFromPointerX(e.clientX, rect, count, dims));
        }}
        onMouseLeave={() => setHoveredHourIndex(null)}
      >
        {yTicks.map((val, idx) => {
          const y = yForValue(val, minCape, maxCape, dims);
          return (
            <g key={idx}>
              <line
                x1={dims.padLeft}
                y1={y}
                x2={dims.width - dims.padRight}
                y2={y}
                stroke="#15202B"
                strokeWidth={1}
              />
              <text
                x={dims.padLeft - 5}
                y={y + 3}
                textAnchor="end"
                fill="#64748b"
                fontSize="8.5"
                fontFamily="JetBrains Mono, monospace"
              >
                {Math.round(val)}
              </text>
            </g>
          );
        })}

        {/* CAPE Curves */}
        {capeSeries.map(({ meta, vals }) => (
          <path
            key={meta.id}
            d={buildPolylinePath(vals, minCape, maxCape, dims)}
            fill="none"
            stroke={meta.color}
            strokeWidth={1.6}
          />
        ))}

        {/* 500 hPa Jet Speed Dashed Overlay */}
        {wind500Series.length > 0 && (
          <path
            d={buildPolylinePath(wind500Series, 0, maxJet, dims)}
            fill="none"
            stroke="#E2E8F0"
            strokeOpacity={0.55}
            strokeDasharray="4 2"
            strokeWidth={1.2}
          />
        )}

        {count > 0 && (
          <line
            x1={xForIndex(activeIdx, count, dims)}
            y1={dims.padTop}
            x2={xForIndex(activeIdx, count, dims)}
            y2={dims.height - dims.padBottom}
            stroke="#38BDF8"
            strokeOpacity={0.5}
            strokeWidth={1}
          />
        )}
      </svg>

      <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 border-t border-[#15202B] pt-1 font-mono text-[9px] tabular-nums">
        {capeSeries.map(({ meta, vals }) => (
          <span key={meta.id} className="flex items-center gap-1">
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: meta.color }}
            />
            <span className="text-slate-400">{meta.shortName}:</span>
            <span className="text-slate-100">
              {vals[activeIdx] !== null && vals[activeIdx] !== undefined
                ? `${Math.round(vals[activeIdx]!)} J/kg`
                : '--'}
            </span>
          </span>
        ))}
        {wind500Series[activeIdx] !== null && wind500Series[activeIdx] !== undefined && (
          <span className="text-slate-300">
            500hPa: {Math.round(wind500Series[activeIdx]!)} {unitSpec.windUnit}
          </span>
        )}
      </div>
    </div>
  );
}
