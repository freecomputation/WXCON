import { useMemo } from 'react';
import { computeModelConsensus } from '../../engine/modelAlign';
import { useWxconStore } from '../../store/useWxconStore';
import type { AlignedForecastData } from '../../types/weather';
import {
  convertPrecipFromMm,
  convertTempFromC,
  convertWindFromKmh,
  getUnitSpec,
} from '../../utils/units';

interface ModelMatrixProps {
  forecast: AlignedForecastData;
  windowHours: number;
}

export function ModelMatrix({ forecast, windowHours }: ModelMatrixProps) {
  const units = useWxconStore((s) => s.units);
  const unitSpec = getUnitSpec(units);

  const rows = useMemo(
    () => computeModelConsensus(forecast, Math.min(windowHours, 48)),
    [forecast, windowHours],
  );

  return (
    <div className="rounded border border-[#1C2733] bg-[#06090D] p-2">
      <div className="mb-1 flex items-center justify-between font-mono text-[10px]">
        <span className="font-semibold tracking-wider text-slate-300">
          48H MODEL AGREEMENT MATRIX
        </span>
        <span className="text-slate-500">CONSENSUS DELTA</span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse font-mono text-[10px] tabular-nums">
          <thead>
            <tr className="border-b border-[#1C2733] text-left text-[9px] text-slate-500">
              <th className="py-1 pr-2">MODEL</th>
              <th className="py-1 px-1.5 text-right">HI/LO</th>
              <th className="py-1 px-1.5 text-right">Δ</th>
              <th className="py-1 px-1.5 text-right">GUST</th>
              <th className="py-1 px-1.5 text-right">CAPE</th>
              <th className="py-1 pl-1.5 text-right">PCP</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const hi = convertTempFromC(r.maxTempC, units);
              const lo = convertTempFromC(r.minTempC, units);
              const gust = convertWindFromKmh(r.maxGustKmh, units);
              const precip = convertPrecipFromMm(r.totalPrecipMm, units);
              const delta =
                r.tempDeltaFromConsensusC !== null
                  ? units === 'us'
                    ? r.tempDeltaFromConsensusC * 1.8
                    : r.tempDeltaFromConsensusC
                  : null;

              return (
                <tr key={r.modelId} className="border-b border-[#121B24] last:border-b-0">
                  <td className="py-1 pr-2">
                    <span className="flex items-center gap-1.5">
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: r.color }}
                      />
                      <span className="font-semibold text-slate-200">{r.shortName}</span>
                    </span>
                  </td>

                  {!r.available ? (
                    <td colSpan={5} className="py-1 text-right text-[9px] text-slate-600">
                      OUTSIDE MODEL DOMAIN
                    </td>
                  ) : (
                    <>
                      <td className="py-1 px-1.5 text-right text-slate-200">
                        {hi !== null ? Math.round(hi) : '--'}/
                        {lo !== null ? Math.round(lo) : '--'}
                        {unitSpec.tempUnit}
                      </td>
                      <td
                        className={`py-1 px-1.5 text-right font-semibold ${
                          delta === null
                            ? 'text-slate-500'
                            : Math.abs(delta) >= (units === 'us' ? 3 : 1.7)
                              ? delta > 0
                                ? 'text-amber-300'
                                : 'text-sky-300'
                              : 'text-slate-400'
                        }`}
                      >
                        {delta !== null
                          ? `${delta > 0 ? '+' : ''}${delta.toFixed(1)}`
                          : '--'}
                      </td>
                      <td className="py-1 px-1.5 text-right text-slate-300">
                        {gust !== null ? `${Math.round(gust)}` : '--'}
                      </td>
                      <td className="py-1 px-1.5 text-right text-slate-300">
                        {r.maxCapeJkg !== null ? `${Math.round(r.maxCapeJkg)}` : '--'}
                      </td>
                      <td className="py-1 pl-1.5 text-right text-emerald-300">
                        {precip !== null ? precip.toFixed(units === 'us' ? 2 : 1) : '--'}
                      </td>
                    </>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
