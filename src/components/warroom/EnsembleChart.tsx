import { useMemo } from 'react';
import { useWxconStore } from '../../store/useWxconStore';
import { DETERMINISTIC_MODELS, type ModelId } from '../../types/app';
import type { AlignedForecastData, EnsembleQuantileBundle } from '../../types/weather';
import { convertTempFromC, getUnitSpec } from '../../utils/units';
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

interface EnsembleChartProps {
  forecast: AlignedForecastData;
  ensemble?: EnsembleQuantileBundle;
  maxHours: number;
}

export function EnsembleChart({ forecast, ensemble, maxHours }: EnsembleChartProps) {
  const units = useWxconStore((s) => s.units);
  const visibleModels = useWxconStore((s) => s.visibleModels);
  const hoveredHourIndex = useWxconStore((s) => s.hoveredHourIndex);
  const setHoveredHourIndex = useWxconStore((s) => s.setHoveredHourIndex);

  const unitSpec = getUnitSpec(units);
  const dims = DEFAULT_CHART_DIMS;

  const times = useMemo(() => forecast.times.slice(0, maxHours), [forecast.times, maxHours]);
  const count = times.length;

  const modelLines = useMemo(() => {
    return DETERMINISTIC_MODELS.filter(
      (m) => visibleModels[m.id] && forecast.models[m.id]?.available,
    ).map((meta) => {
      const vals = forecast.models[meta.id].points
        .slice(0, maxHours)
        .map((p) => convertTempFromC(p.tempC, units));
      return { meta, vals };
    });
  }, [forecast, visibleModels, maxHours, units]);

  const ensBands = useMemo(() => {
    if (!ensemble) return null;
    const slice = ensemble.temperatureC.slice(0, maxHours);
    return {
      p10: slice.map((p) => convertTempFromC(p.p10, units)),
      p25: slice.map((p) => convertTempFromC(p.p25, units)),
      p50: slice.map((p) => convertTempFromC(p.p50, units)),
      p75: slice.map((p) => convertTempFromC(p.p75, units)),
      p90: slice.map((p) => convertTempFromC(p.p90, units)),
    };
  }, [ensemble, maxHours, units]);

  const [minVal, maxVal] = useMemo(() => {
    const allArrays = [
      ...modelLines.map((l) => l.vals),
      ...(ensBands ? [ensBands.p10, ensBands.p90] : []),
    ];
    return computeRange(allArrays, { minSpan: units === 'us' ? 12 : 6 });
  }, [modelLines, ensBands, units]);

  const yTicks = [minVal, (minVal + maxVal) / 2, maxVal];
  const xTickIndices =
    count > 4 ? [0, Math.floor(count * 0.33), Math.floor(count * 0.66), count - 1] : [0];

  const activeIdx =
    hoveredHourIndex !== null && hoveredHourIndex < count ? hoveredHourIndex : 0;

  const hrrrCutoffX =
    forecast.hrrrCutoffIndex >= 0 && forecast.hrrrCutoffIndex < count - 1
      ? xForIndex(forecast.hrrrCutoffIndex, count, dims)
      : null;

  return (
    <div className="rounded border border-[#1C2733] bg-[#06090D] p-2">
      <div className="mb-1 flex items-center justify-between font-mono text-[10px]">
        <span className="font-semibold tracking-wider text-slate-300">
          SURFACE TEMP & ENSEMBLE SPREAD ({unitSpec.tempUnit})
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
        {/* HRRR Horizon Boundary Shading */}
        {hrrrCutoffX !== null && (
          <g>
            <rect
              x={hrrrCutoffX}
              y={dims.padTop}
              width={dims.width - dims.padRight - hrrrCutoffX}
              height={dims.height - dims.padTop - dims.padBottom}
              fill="rgba(148, 163, 184, 0.04)"
            />
            <line
              x1={hrrrCutoffX}
              y1={dims.padTop}
              x2={hrrrCutoffX}
              y2={dims.height - dims.padBottom}
              stroke="#334155"
              strokeDasharray="2 3"
              strokeWidth={1}
            />
            <text
              x={hrrrCutoffX + 4}
              y={dims.padTop + 9}
              fill="#64748b"
              fontSize="8"
              fontFamily="JetBrains Mono, monospace"
            >
              HRRR END
            </text>
          </g>
        )}

        {/* Horizontal gridlines & Y ticks */}
        {yTicks.map((val, idx) => {
          const y = yForValue(val, minVal, maxVal, dims);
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
                {Math.round(val)}°
              </text>
            </g>
          );
        })}

        {/* X ticks */}
        {xTickIndices.map((idx) => (
          <text
            key={idx}
            x={xForIndex(idx, count, dims)}
            y={dims.height - 5}
            textAnchor={idx === 0 ? 'start' : idx === count - 1 ? 'end' : 'middle'}
            fill="#64748b"
            fontSize="8"
            fontFamily="JetBrains Mono, monospace"
          >
            {times[idx] ? formatChartTickTime(times[idx]) : ''}
          </text>
        ))}

        {/* Ensemble Ribbons (P10-P90 & P25-P75) */}
        {ensBands && (
          <>
            <path
              d={buildBandPath(ensBands.p10, ensBands.p90, minVal, maxVal, dims)}
              fill="rgba(56, 189, 248, 0.14)"
            />
            <path
              d={buildBandPath(ensBands.p25, ensBands.p75, minVal, maxVal, dims)}
              fill="rgba(56, 189, 248, 0.24)"
            />
            <path
              d={buildPolylinePath(ensBands.p50, minVal, maxVal, dims)}
              fill="none"
              stroke="rgba(186, 230, 253, 0.65)"
              strokeDasharray="3 3"
              strokeWidth={1.1}
            />
          </>
        )}

        {/* Deterministic Model Curves */}
        {modelLines.map(({ meta, vals }) => (
          <path
            key={meta.id}
            d={buildPolylinePath(vals, minVal, maxVal, dims)}
            fill="none"
            stroke={meta.color}
            strokeWidth={1.7}
            strokeLinejoin="round"
          />
        ))}

        {/* Crosshair Line */}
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

      {/* Active Hour Readout Strip */}
      <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 border-t border-[#15202B] pt-1 font-mono text-[9px] tabular-nums">
        {modelLines.map(({ meta, vals }) => {
          const v = vals[activeIdx];
          return (
            <span key={meta.id as ModelId} className="flex items-center gap-1">
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: meta.color }}
              />
              <span className="text-slate-400">{meta.shortName}:</span>
              <span className="text-slate-100 font-semibold">
                {v !== null && v !== undefined ? `${v.toFixed(1)}${unitSpec.tempUnit}` : '--'}
              </span>
            </span>
          );
        })}
        {ensBands && ensBands.p10[activeIdx] !== null && ensBands.p90[activeIdx] !== null && (
          <span className="text-sky-300/80">
            ENS P10–P90: {ensBands.p10[activeIdx]!.toFixed(0)}–{ensBands.p90[activeIdx]!.toFixed(0)}
            {unitSpec.tempUnit}
          </span>
        )}
      </div>
    </div>
  );
}
