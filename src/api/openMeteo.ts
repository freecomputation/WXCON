import { normalizeMultiModelForecast, type RawOpenMeteoForecastResponse } from '../engine/modelAlign';
import { normalizeEnsembleResponse, type RawOpenMeteoEnsembleResponse } from '../engine/quantiles';
import type { EnsembleModelId } from '../types/app';
import type {
  AlignedForecastData,
  EnsembleQuantileBundle,
  GeocodeResult,
  NwpGridPoint,
} from '../types/weather';

const DEFAULT_FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const DEFAULT_ENSEMBLE_URL = 'https://ensemble-api.open-meteo.com/v1/ensemble';
const GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search';

const DETERMINISTIC_MODEL_LIST = [
  'ncep_hrrr_conus',
  'ecmwf_ifs025',
  'gfs_global',
  'icon_seamless',
].join(',');

const DETERMINISTIC_HOURLY_VARS = [
  'temperature_2m',
  'dew_point_2m',
  'precipitation',
  'wind_speed_10m',
  'wind_gusts_10m',
  'wind_direction_10m',
  'surface_pressure',
  'cape',
  'convective_inhibition',
  'temperature_500hPa',
  'geopotential_height_500hPa',
  'wind_speed_500hPa',
].join(',');

export async function fetchMultiModelForecast(params: {
  lat: number;
  lon: number;
  forecastDays?: number;
  openMeteoBaseUrl?: string;
  signal?: AbortSignal;
}): Promise<AlignedForecastData> {
  const base = params.openMeteoBaseUrl?.trim()
    ? `${params.openMeteoBaseUrl.replace(/\/$/, '')}/v1/forecast`
    : DEFAULT_FORECAST_URL;

  const url = new URL(base);
  url.searchParams.set('latitude', params.lat.toFixed(4));
  url.searchParams.set('longitude', params.lon.toFixed(4));
  url.searchParams.set('models', DETERMINISTIC_MODEL_LIST);
  url.searchParams.set('hourly', DETERMINISTIC_HOURLY_VARS);
  url.searchParams.set('forecast_days', String(params.forecastDays ?? 7));
  url.searchParams.set('timezone', 'GMT');

  const res = await fetch(url.toString(), { signal: params.signal });
  if (!res.ok) {
    throw new Error(`Open-Meteo Forecast HTTP ${res.status}`);
  }
  const raw = (await res.json()) as RawOpenMeteoForecastResponse;
  return normalizeMultiModelForecast(raw);
}

export async function fetchEnsembleForecast(params: {
  lat: number;
  lon: number;
  modelId: EnsembleModelId;
  forecastDays?: number;
  ensembleBaseUrl?: string;
  signal?: AbortSignal;
}): Promise<EnsembleQuantileBundle> {
  const base = params.ensembleBaseUrl?.trim()
    ? `${params.ensembleBaseUrl.replace(/\/$/, '')}/v1/ensemble`
    : DEFAULT_ENSEMBLE_URL;

  const url = new URL(base);
  url.searchParams.set('latitude', params.lat.toFixed(4));
  url.searchParams.set('longitude', params.lon.toFixed(4));
  url.searchParams.set('models', params.modelId);
  url.searchParams.set('hourly', 'temperature_2m,precipitation,wind_gusts_10m');
  url.searchParams.set('forecast_days', String(params.forecastDays ?? 7));
  url.searchParams.set('timezone', 'GMT');

  const res = await fetch(url.toString(), { signal: params.signal });
  if (!res.ok) {
    throw new Error(`Open-Meteo Ensemble HTTP ${res.status}`);
  }
  const raw = (await res.json()) as RawOpenMeteoEnsembleResponse;
  return normalizeEnsembleResponse(raw, params.modelId);
}

interface RawMultiCoordItem {
  latitude: number;
  longitude: number;
  current?: {
    temperature_2m?: number | null;
    wind_speed_10m?: number | null;
    wind_direction_10m?: number | null;
    cape?: number | null;
  };
}

/**
 * Fetches a 6x5 synoptic grid of surface wind & CAPE over the current map bounds
 * using Open-Meteo multi-coordinate batching (single HTTP request, AGPL-3.0 clean).
 */
export async function fetchRegionalNwpGrid(params: {
  west: number;
  south: number;
  east: number;
  north: number;
  openMeteoBaseUrl?: string;
  signal?: AbortSignal;
}): Promise<NwpGridPoint[]> {
  const cols = 6;
  const rows = 5;
  const minLat = Math.max(-72, Math.min(72, params.south));
  const maxLat = Math.max(-72, Math.min(72, params.north));
  const minLon = Math.max(-180, params.west);
  const maxLon = Math.min(180, params.east);

  if (maxLat <= minLat || maxLon <= minLon) return [];

  const lats: string[] = [];
  const lons: string[] = [];

  for (let r = 0; r < rows; r += 1) {
    const lat = minLat + ((r + 0.5) / rows) * (maxLat - minLat);
    for (let c = 0; c < cols; c += 1) {
      const lon = minLon + ((c + 0.5) / cols) * (maxLon - minLon);
      lats.push(lat.toFixed(2));
      lons.push(lon.toFixed(2));
    }
  }

  const base = params.openMeteoBaseUrl?.trim()
    ? `${params.openMeteoBaseUrl.replace(/\/$/, '')}/v1/forecast`
    : DEFAULT_FORECAST_URL;

  const url = new URL(base);
  url.searchParams.set('latitude', lats.join(','));
  url.searchParams.set('longitude', lons.join(','));
  url.searchParams.set('current', 'temperature_2m,wind_speed_10m,wind_direction_10m,cape');

  const res = await fetch(url.toString(), { signal: params.signal });
  if (!res.ok) {
    throw new Error(`Open-Meteo Grid HTTP ${res.status}`);
  }
  const data = (await res.json()) as RawMultiCoordItem | RawMultiCoordItem[];
  const list = Array.isArray(data) ? data : [data];

  return list.map((item) => ({
    lat: item.latitude,
    lon: item.longitude,
    tempC: item.current?.temperature_2m ?? null,
    windSpeedKmh: item.current?.wind_speed_10m ?? null,
    windDirDeg: item.current?.wind_direction_10m ?? null,
    capeJkg: item.current?.cape ?? null,
  }));
}

interface RawGeocodingResponse {
  results?: Array<{
    id: number;
    name: string;
    latitude: number;
    longitude: number;
    country_code: string;
    admin1?: string;
    admin2?: string;
    elevation?: number;
  }>;
}

export async function searchLocations(
  query: string,
  signal?: AbortSignal,
): Promise<GeocodeResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const url = new URL(GEOCODING_URL);
  url.searchParams.set('name', trimmed);
  url.searchParams.set('count', '8');
  url.searchParams.set('language', 'en');
  url.searchParams.set('format', 'json');

  const res = await fetch(url.toString(), { signal });
  if (!res.ok) {
    throw new Error(`Open-Meteo Geocoding HTTP ${res.status}`);
  }

  const data = (await res.json()) as RawGeocodingResponse;
  return (data.results ?? []).map((item) => ({
    id: item.id,
    name: item.name,
    latitude: item.latitude,
    longitude: item.longitude,
    countryCode: item.country_code,
    admin1: item.admin1,
    admin2: item.admin2,
    elevation: item.elevation,
  }));
}
