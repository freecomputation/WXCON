import { useMemo } from 'react';
import { useWxconStore } from '../../store/useWxconStore';
import { DETERMINISTIC_MODELS } from '../../types/app';
import type { AlignedForecastData, EnsembleQuantileBundle } from '../../types/weather';
import { convertPrecipFromMm, convertWindFromKmh, getUnitSpec } from '../../utils/units';
import {
  buildBandPath,
  buildPolylinePath,
  computeRange,
  DEFAULT_CHART_DIMS,
  formatChartTickTime,
  indexFromPointerX,
  xForIndex,
  yForValue,
} from './chartUtils';

interface PrecipWindChartProps {
  forecast: AlignedForecastData;
  ensemble?: EnsembleQuantileBundle;
  maxHours: number;
}

export function PrecipWindChart({ forecast, ensemble, maxHours }: PrecipWindChartProps) {
  const units = useWxconStore((s) => s.units);
  const visibleModels = useWxconStore((s) => s.visibleModels);
  const hoveredHourIndex = useWxconStore((s) => s.hoveredHourIndex);
  const setHoveredHourIndex = useWxconStore((s) => s.setHoveredHourIndex);

  const unitSpec = getUnitSpec(units);
  const dims = DEFAULT_CHART_DIMS;
  const times = useMemo(() => forecast.times.slice(0, maxHours), [forecast.times, maxHours]);
  const count = times.length;

  const gustLines = useMemo(() => {
    return DETERMINISTIC_MODELS.filter(
      (m) => visibleModels[m.id] && forecast.models[m.id]?.available,
    ).map((meta) => ({
      meta,
      vals: forecast.models[meta.id].points
        .slice(0, maxHours)
        .map((p) => convertWindFromKmh(p.windGustKmh, units)),
    }));
  }, [forecast, visibleModels, maxHours, units]);

  const ensGustBands = useMemo(() => {
    if (!ensemble) return null;
    const slice = ensemble.windGustKmh.slice(0, maxHours);
    return {
      p10: slice.map((p) => convertWindFromKmh(p.p10, units)),
      p90: slice.map((p) => convertWindFromKmh(p.p90, units)),
    };
  }, [ensemble, maxHours, units]);

  // Mean precip across active models per hour for background bars
  const meanPrecip = useMemo(() => {
    const active = DETERMINISTIC_MODELS.filter(
      (m) => visibleModels[m.id] && forecast.models[m.id]?.available,
    );
    return times.map((_, i) => {
      let sum = 0;
      let n = 0;
      for (const m of active) {
        const pt = forecast.models[m.id].points[i];
        const v = pt ? convertPrecipFromMm(pt.precipMm, units) : null;
        if (v !== null) {
          sum += v;
          n += 1;
        }
      }
      return n > 0 ? sum / n : 0;
    });
  }, [forecast, visibleModels, times, units]);

  const [, maxWind] = useMemo(() => {
    return computeRange(
      [
        ...gustLines.map((g) => g.vals),
        ...(ensGustBands ? [ensGustBands.p90] : []),
      ],
      { forceMinZero: true, minSpan: units === 'si' ? 15 : 30 },
    );
  }, [gustLines, ensGustBands, units]);

  const [, maxPrecip] = useMemo(() => {
    return computeRange([meanPrecip], {
      forceMinZero: true,
      minSpan: units === 'us' ? 0.25 : 5,
    });
  }, [meanPrecip, units]);

  const activeIdx =
    hoveredHourIndex !== null && hoveredHourIndex < count ? hoveredHourIndex : 0;
  const yTicks = [0, maxWind / 2, maxWind];
  const barW = Math.max(1.5, (dims.width - dims.padLeft - dims.padRight) / Math.max(1, count) - 0.8);

  return (
    <div className="rounded border border-[#1C2733] bg-[#06090D] p-2">
      <div className="mb-1 flex items-center justify-between font-mono text-[10px]">
        <span className="font-semibold tracking-wider text-slate-300">
          GUSTS ({unitSpec.windUnit}) & MEAN PRECIP ({unitSpec.precipUnit}/h)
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
          const y = yForValue(val, 0, maxWind, dims);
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

        {/* Precip Bars */}
        {meanPrecip.map((val, i) => {
          if (val <= 0) return null;
          const x = xForIndex(i, count, dims) - barW / 2;
          const y = yForValue(val, 0, maxPrecip, dims);
          const bottom = yForValue(0, 0, maxPrecip, dims);
          return (
            <rect
              key={i}
              x={x}
              y={y}
              width={barW}
              height={Math.max(1, bottom - y)}
              fill="rgba(16, 185, 129, 0.35)"
            />
          );
        })}

        {/* Ensemble Gust Envelope */}
        {ensGustBands && (
          <path
            d={buildBandPath(ensGustBands.p10, ensGustBands.p90, 0, maxWind, dims)}
            fill="rgba(56, 189, 248, 0.12)"
          />
        )}

        {/* Deterministic Wind Gust Lines */}
        {gustLines.map(({ meta, vals }) => (
          <path
            key={meta.id}
            d={buildPolylinePath(vals, 0, maxWind, dims)}
            fill="none"
            stroke={meta.color}
            strokeWidth={1.6}
          />
        ))}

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
        {gustLines.map(({ meta, vals }) => (
          <span key={meta.id} className="flex items-center gap-1">
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: meta.color }}
            />
            <span className="text-slate-400">{meta.shortName}:</span>
            <span className="text-slate-100">
              {vals[activeIdx] !== null && vals[activeIdx] !== undefined
                ? `${Math.round(vals[activeIdx]!)} ${unitSpec.windUnit}`
                : '--'}
            </span>
          </span>
        ))}
        <span className="text-emerald-300">
          PCP: {meanPrecip[activeIdx]?.toFixed(units === 'us' ? 2 : 1) ?? '0'} {unitSpec.precipUnit}
        </span>
      </div>
    </div>
  );
}
