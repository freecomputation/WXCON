import type { EnsembleModelId, ModelId, ModelMeta } from './app';

export interface NwsAlertParameters {
  NWSheadline?: string[];
  AWIPSidentifier?: string[];
  VTEC?: string[];
  [key: string]: unknown;
}

export interface NwsAlertProperties {
  id: string;
  event: string;
  headline: string | null;
  severity: 'Extreme' | 'Severe' | 'Moderate' | 'Minor' | 'Unknown' | string;
  certainty: string;
  urgency: string;
  areaDesc: string;
  senderName: string;
  sent: string;
  effective: string;
  onset: string | null;
  expires: string;
  ends: string | null;
  status: string;
  messageType: string;
  description: string;
  instruction: string | null;
  parameters?: NwsAlertParameters;
}

export type GeoJsonPolygonGeometry =
  | { type: 'Polygon'; coordinates: number[][][] }
  | { type: 'MultiPolygon'; coordinates: number[][][][] };

export interface NwsAlertFeature {
  id: string;
  type: 'Feature';
  geometry: GeoJsonPolygonGeometry | null;
  properties: NwsAlertProperties;
}

export interface NwsAlertCollection {
  type: 'FeatureCollection';
  features: NwsAlertFeature[];
  updated?: string;
}

export interface HourlySeriesPoint {
  time: string;
  tempC: number | null;
  dewPointC: number | null;
  precipMm: number | null;
  windSpeedKmh: number | null;
  windGustKmh: number | null;
  windDirDeg: number | null;
  pressureHpa: number | null;
  capeJkg: number | null;
  cinJkg: number | null;
  temp500C: number | null;
  height500M: number | null;
  wind500Kmh: number | null;
}

export interface ModelForecastSeries {
  model: ModelMeta;
  available: boolean;
  points: HourlySeriesPoint[];
}

export interface AlignedForecastData {
  latitude: number;
  longitude: number;
  elevationM: number | null;
  times: string[];
  models: Record<ModelId, ModelForecastSeries>;
  hrrrCutoffIndex: number;
}

export interface EnsembleQuantilePoint {
  time: string;
  p10: number | null;
  p25: number | null;
  p50: number | null;
  p75: number | null;
  p90: number | null;
  min: number | null;
  max: number | null;
  spread: number | null;
  memberCount: number;
}

export interface EnsembleQuantileBundle {
  modelId: EnsembleModelId;
  times: string[];
  temperatureC: EnsembleQuantilePoint[];
  precipitationMm: EnsembleQuantilePoint[];
  windGustKmh: EnsembleQuantilePoint[];
  divergenceIndex: number;
}

export interface GeocodeResult {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  countryCode: string;
  admin1?: string;
  admin2?: string;
  elevation?: number;
}

export interface NwpGridPoint {
  lat: number;
  lon: number;
  tempC: number | null;
  windSpeedKmh: number | null;
  windDirDeg: number | null;
  capeJkg: number | null;
}
