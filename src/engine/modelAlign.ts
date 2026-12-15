import { DETERMINISTIC_MODELS, type ModelId } from '../types/app';
import type {
  AlignedForecastData,
  HourlySeriesPoint,
  ModelForecastSeries,
} from '../types/weather';

export interface RawOpenMeteoForecastResponse {
  latitude: number;
  longitude: number;
  elevation?: number;
  hourly?: {
    time?: string[];
    [key: string]: (number | null)[] | string[] | undefined;
  };
}

function readNum(
  hourly: NonNullable<RawOpenMeteoForecastResponse['hourly']>,
  variable: string,
  modelId: ModelId,
  index: number,
): number | null {
  const suffixed = hourly[`${variable}_${modelId}`];
  const fallback = hourly[variable];
  const arr = Array.isArray(suffixed) ? suffixed : Array.isArray(fallback) ? fallback : null;
  if (!arr) return null;
  const val = arr[index];
  return typeof val === 'number' && Number.isFinite(val) ? val : null;
}

function hasAnyModelData(
  hourly: NonNullable<RawOpenMeteoForecastResponse['hourly']>,
  modelId: ModelId,
): boolean {
  const probeVars = ['temperature_2m', 'wind_speed_10m', 'precipitation'];
  for (const v of probeVars) {
    const arr = hourly[`${v}_${modelId}`];
    if (Array.isArray(arr) && arr.some((x) => typeof x === 'number' && Number.isFinite(x))) {
      return true;
    }
  }
  return false;
}

/**
 * Normalizes a multi-model Open-Meteo `/v1/forecast` response onto a single UTC timeline.
 * Handles regional models (like HRRR CONUS) gracefully when unavailable outside domain
 * or after their ~48h horizon.
 */
export function normalizeMultiModelForecast(
  raw: RawOpenMeteoForecastResponse,
): AlignedForecastData {
  const hourly = raw.hourly;
  const times = Array.isArray(hourly?.time) ? hourly.time : [];

  const models = {} as Record<ModelId, ModelForecastSeries>;

  for (const meta of DETERMINISTIC_MODELS) {
    const available = hourly ? hasAnyModelData(hourly, meta.id) : false;
    const points: HourlySeriesPoint[] =
      hourly && available
        ? times.map((time, i) => ({
            time,
            tempC: readNum(hourly, 'temperature_2m', meta.id, i),
            dewPointC: readNum(hourly, 'dew_point_2m', meta.id, i),
            precipMm: readNum(hourly, 'precipitation', meta.id, i),
            windSpeedKmh: readNum(hourly, 'wind_speed_10m', meta.id, i),
            windGustKmh: readNum(hourly, 'wind_gusts_10m', meta.id, i),
            windDirDeg: readNum(hourly, 'wind_direction_10m', meta.id, i),
            pressureHpa: readNum(hourly, 'surface_pressure', meta.id, i),
            capeJkg: readNum(hourly, 'cape', meta.id, i),
            cinJkg: readNum(hourly, 'convective_inhibition', meta.id, i),
            temp500C: readNum(hourly, 'temperature_500hPa', meta.id, i),
            height500M: readNum(hourly, 'geopotential_height_500hPa', meta.id, i),
            wind500Kmh: readNum(hourly, 'wind_speed_500hPa', meta.id, i),
          }))
        : [];

    models[meta.id] = {
      model: meta,
      available,
      points,
    };
  }

  let hrrrCutoffIndex = -1;
  const hrrrPoints = models.ncep_hrrr_conus.points;
  for (let i = hrrrPoints.length - 1; i >= 0; i -= 1) {
    if (hrrrPoints[i].tempC !== null || hrrrPoints[i].windSpeedKmh !== null) {
      hrrrCutoffIndex = i;
      break;
    }
  }

  return {
    latitude: raw.latitude,
    longitude: raw.longitude,
    elevationM: typeof raw.elevation === 'number' ? raw.elevation : null,
    times,
    models,
    hrrrCutoffIndex,
  };
}

export interface ModelConsensusSummaryRow {
  modelId: ModelId;
  shortName: string;
  color: string;
  available: boolean;
  horizonHours: number;
  maxTempC: number | null;
  minTempC: number | null;
  maxGustKmh: number | null;
  maxCapeJkg: number | null;
  totalPrecipMm: number | null;
  tempDeltaFromConsensusC: number | null;
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

/**
 * Computes summary metrics over a common comparison window (default 48h so HRRR aligns fairly
 * alongside global models, falling back to full window when HRRR is unavailable).
 */
export function computeModelConsensus(
  aligned: AlignedForecastData,
  windowHours = 48,
): ModelConsensusSummaryRow[] {
  const rows: ModelConsensusSummaryRow[] = DETERMINISTIC_MODELS.map((meta) => {
    const series = aligned.models[meta.id];
    if (!series.available || series.points.length === 0) {
      return {
        modelId: meta.id,
        shortName: meta.shortName,
        color: meta.color,
        available: false,
        horizonHours: 0,
        maxTempC: null,
        minTempC: null,
        maxGustKmh: null,
        maxCapeJkg: null,
        totalPrecipMm: null,
        tempDeltaFromConsensusC: null,
      };
    }

    const slice = series.points.slice(0, windowHours);
    let maxTemp = -Infinity;
    let minTemp = Infinity;
    let maxGust = -Infinity;
    let maxCape = -Infinity;
    let totalPrecip = 0;
    let precipCount = 0;
    let validHours = 0;

    for (const pt of slice) {
      if (pt.tempC !== null) {
        maxTemp = Math.max(maxTemp, pt.tempC);
        minTemp = Math.min(minTemp, pt.tempC);
        validHours += 1;
      }
      if (pt.windGustKmh !== null) maxGust = Math.max(maxGust, pt.windGustKmh);
      if (pt.capeJkg !== null) maxCape = Math.max(maxCape, pt.capeJkg);
      if (pt.precipMm !== null) {
        totalPrecip += pt.precipMm;
        precipCount += 1;
      }
    }

    return {
      modelId: meta.id,
      shortName: meta.shortName,
      color: meta.color,
      available: validHours > 0,
      horizonHours: series.points.filter((p) => p.tempC !== null).length,
      maxTempC: maxTemp > -Infinity ? maxTemp : null,
      minTempC: minTemp < Infinity ? minTemp : null,
      maxGustKmh: maxGust > -Infinity ? maxGust : null,
      maxCapeJkg: maxCape > -Infinity ? maxCape : null,
      totalPrecipMm: precipCount > 0 ? totalPrecip : null,
      tempDeltaFromConsensusC: null,
    };
  });

  const maxTemps = rows.map((r) => r.maxTempC).filter((v): v is number => v !== null);
  const consensusMax = median(maxTemps);

  if (consensusMax !== null) {
    for (const row of rows) {
      if (row.maxTempC !== null) {
        row.tempDeltaFromConsensusC = row.maxTempC - consensusMax;
      }
    }
  }

  return rows;
}
