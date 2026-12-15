import type { EnsembleModelId } from '../types/app';
import type { EnsembleQuantileBundle, EnsembleQuantilePoint } from '../types/weather';

export interface RawOpenMeteoEnsembleResponse {
  latitude: number;
  longitude: number;
  hourly?: {
    time?: string[];
    [key: string]: (number | null)[] | string[] | undefined;
  };
}

/**
 * Computes a linearly interpolated quantile (0..1) from an ascending sorted array.
 */
export function computePercentile(sortedValues: number[], quantile: number): number | null {
  if (sortedValues.length === 0) return null;
  if (sortedValues.length === 1) return sortedValues[0];
  const clamped = Math.min(1, Math.max(0, quantile));
  const index = clamped * (sortedValues.length - 1);
  const lower = Math.floor(index);
  const upper = Math.ceil(index);
  if (lower === upper) return sortedValues[lower];
  const weight = index - lower;
  return sortedValues[lower] * (1 - weight) + sortedValues[upper] * weight;
}

/**
 * Extracts all ensemble member series matching `baseVar` (including control + `_memberXX`)
 * and returns quantile summaries per timestamp.
 */
export function extractEnsembleQuantiles(
  hourly: RawOpenMeteoEnsembleResponse['hourly'],
  baseVar: string,
): EnsembleQuantilePoint[] {
  const times = hourly?.time;
  if (!hourly || !Array.isArray(times) || times.length === 0) return [];

  const memberPattern = new RegExp(`^${baseVar}(?:_member\\d+)?$`);
  const memberArrays: (number | null)[][] = [];

  for (const [key, series] of Object.entries(hourly)) {
    if (key === 'time') continue;
    if (memberPattern.test(key) && Array.isArray(series)) {
      memberArrays.push(series as (number | null)[]);
    }
  }

  return times.map((time, idx) => {
    const values: number[] = [];
    for (const arr of memberArrays) {
      const v = arr[idx];
      if (typeof v === 'number' && Number.isFinite(v)) {
        values.push(v);
      }
    }
    values.sort((a, b) => a - b);

    if (values.length === 0) {
      return {
        time,
        p10: null,
        p25: null,
        p50: null,
        p75: null,
        p90: null,
        min: null,
        max: null,
        spread: null,
        memberCount: 0,
      };
    }

    const p10 = computePercentile(values, 0.1);
    const p25 = computePercentile(values, 0.25);
    const p50 = computePercentile(values, 0.5);
    const p75 = computePercentile(values, 0.75);
    const p90 = computePercentile(values, 0.9);
    const spread = p90 !== null && p10 !== null ? p90 - p10 : null;

    return {
      time,
      p10,
      p25,
      p50,
      p75,
      p90,
      min: values[0],
      max: values[values.length - 1],
      spread,
      memberCount: values.length,
    };
  });
}

function meanSpread(points: EnsembleQuantilePoint[], maxHours = 72): number {
  const slice = points.slice(0, maxHours);
  let sum = 0;
  let count = 0;
  for (const pt of slice) {
    if (pt.spread !== null && Number.isFinite(pt.spread)) {
      sum += pt.spread;
      count += 1;
    }
  }
  return count > 0 ? sum / count : 0;
}

/**
 * Computes a normalized 0..100 Ensemble Divergence Index across temperature (°C),
 * wind gusts (km/h), and precipitation (mm) over the first 72 forecast hours.
 */
export function computeEnsembleDivergenceIndex(
  tempPoints: EnsembleQuantilePoint[],
  precipPoints: EnsembleQuantilePoint[],
  windPoints: EnsembleQuantilePoint[],
): number {
  const tempSpread = meanSpread(tempPoints, 72); // ~6°C P90-P10 spread is quite high
  const windSpread = meanSpread(windPoints, 72); // ~25 km/h spread is quite high
  const precipSpread = meanSpread(precipPoints, 72); // ~4 mm/h spread is quite high

  const tempNorm = Math.min(1, tempSpread / 6.0);
  const windNorm = Math.min(1, windSpread / 25.0);
  const precipNorm = Math.min(1, precipSpread / 4.0);

  const score = (tempNorm * 0.45 + windNorm * 0.3 + precipNorm * 0.25) * 100;
  return Math.round(Math.max(0, Math.min(100, score)));
}

export function normalizeEnsembleResponse(
  raw: RawOpenMeteoEnsembleResponse,
  modelId: EnsembleModelId,
): EnsembleQuantileBundle {
  const times = raw.hourly?.time ?? [];
  const temperatureC = extractEnsembleQuantiles(raw.hourly, 'temperature_2m');
  const precipitationMm = extractEnsembleQuantiles(raw.hourly, 'precipitation');
  const windGustKmh = extractEnsembleQuantiles(raw.hourly, 'wind_gusts_10m');
  const divergenceIndex = computeEnsembleDivergenceIndex(
    temperatureC,
    precipitationMm,
    windGustKmh,
  );

  return {
    modelId,
    times,
    temperatureC,
    precipitationMm,
    windGustKmh,
    divergenceIndex,
  };
}
