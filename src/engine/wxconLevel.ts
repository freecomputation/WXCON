import type { WxconLevel } from '../types/app';
import type {
  AlignedForecastData,
  EnsembleQuantileBundle,
  NwsAlertFeature,
} from '../types/weather';
import { classifyNwsAlert, findIntersectingAlerts } from './geoMatch';

export interface WxconEvaluation {
  level: WxconLevel;
  label: 'EMERGENCY' | 'WARNING' | 'WATCH' | 'ELEVATED' | 'NOMINAL';
  color: string;
  reasons: string[];
  intersectingAlerts: NwsAlertFeature[];
  peakCape24h: number;
  peakGust24hKmh: number;
}

export interface WxconEvaluationInput {
  lat: number;
  lon: number;
  alerts: NwsAlertFeature[];
  forecast?: AlignedForecastData | null;
  ensemble?: EnsembleQuantileBundle | null;
}

const LEVEL_META: Record<
  WxconLevel,
  { label: WxconEvaluation['label']; color: string }
> = {
  1: { label: 'EMERGENCY', color: '#F43F5E' },
  2: { label: 'WARNING', color: '#EF4444' },
  3: { label: 'WATCH', color: '#F59E0B' },
  4: { label: 'ELEVATED', color: '#38BDF8' },
  5: { label: 'NOMINAL', color: '#10B981' },
};

function scanConvectivePeak(forecast: AlignedForecastData | null | undefined) {
  let peakCape24h = 0;
  let peakGust24hKmh = 0;
  let bestCinAtPeak = -999;
  let peakWind500Kmh = 0;

  if (!forecast) {
    return { peakCape24h, peakGust24hKmh, bestCinAtPeak, peakWind500Kmh };
  }

  for (const series of Object.values(forecast.models)) {
    if (!series.available) continue;
    const next24 = series.points.slice(0, 24);
    for (const pt of next24) {
      if (pt.capeJkg !== null && pt.capeJkg > peakCape24h) {
        peakCape24h = pt.capeJkg;
        if (pt.cinJkg !== null) bestCinAtPeak = pt.cinJkg;
      }
      if (pt.windGustKmh !== null && pt.windGustKmh > peakGust24hKmh) {
        peakGust24hKmh = pt.windGustKmh;
      }
      if (pt.wind500Kmh !== null && pt.wind500Kmh > peakWind500Kmh) {
        peakWind500Kmh = pt.wind500Kmh;
      }
    }
  }

  return { peakCape24h, peakGust24hKmh, bestCinAtPeak, peakWind500Kmh };
}

/**
 * Evaluates the operational WXCON threat tier (1 = highest emergency, 5 = nominal)
 * from NWS polygon intersections, convective thermodynamics, and ensemble divergence.
 */
export function evaluateWxconLevel({
  lat,
  lon,
  alerts,
  forecast,
  ensemble,
}: WxconEvaluationInput): WxconEvaluation {
  const intersectingAlerts = findIntersectingAlerts(lat, lon, alerts).sort(
    (a, b) => classifyNwsAlert(b).priority - classifyNwsAlert(a).priority,
  );

  const { peakCape24h, peakGust24hKmh, bestCinAtPeak, peakWind500Kmh } =
    scanConvectivePeak(forecast);
  const divergence = ensemble?.divergenceIndex ?? 0;

  let level: WxconLevel = 5;
  const reasons: string[] = [];

  for (const alert of intersectingAlerts) {
    const cat = classifyNwsAlert(alert);
    if (cat.tier === 'emergency') {
      level = Math.min(level, 1) as WxconLevel;
      reasons.push(`ACTIVE ${alert.properties.event.toUpperCase()} AT TARGET`);
    } else if (cat.tier === 'warning') {
      level = Math.min(level, 2) as WxconLevel;
      reasons.push(`ACTIVE ${alert.properties.event.toUpperCase()} AT TARGET`);
    } else if (cat.tier === 'watch') {
      level = Math.min(level, 3) as WxconLevel;
      reasons.push(`ACTIVE ${alert.properties.event.toUpperCase()} AT TARGET`);
    } else {
      level = Math.min(level, 4) as WxconLevel;
      reasons.push(`NWS ${alert.properties.event.toUpperCase()} AT TARGET`);
    }
  }

  if (peakCape24h >= 1500 && (bestCinAtPeak >= -50 || bestCinAtPeak === -999) && peakWind500Kmh >= 65) {
    level = Math.min(level, 3) as WxconLevel;
    reasons.push(
      `CONVECTIVE ENVIRONMENT: CAPE ${Math.round(peakCape24h)} J/kg + 500hPa JET ${Math.round(peakWind500Kmh * 0.621371)} mph`,
    );
  } else if (peakCape24h >= 500) {
    level = Math.min(level, 4) as WxconLevel;
    reasons.push(`INSTABILITY PRESENT: 24H PEAK CAPE ${Math.round(peakCape24h)} J/kg`);
  }

  if (peakGust24hKmh >= 64) {
    level = Math.min(level, 4) as WxconLevel;
    reasons.push(`SURFACE GUST POTENTIAL: ${Math.round(peakGust24hKmh * 0.621371)} mph`);
  }

  if (divergence >= 55) {
    level = Math.min(level, 4) as WxconLevel;
    reasons.push(`HIGH ENSEMBLE DIVERGENCE INDEX (${divergence}/100)`);
  }

  if (reasons.length === 0) {
    reasons.push('SYNOPTIC CONDITIONS NOMINAL — NO ACTIVE TARGET INTERSECTIONS');
  }

  const meta = LEVEL_META[level];
  return {
    level,
    label: meta.label,
    color: meta.color,
    reasons,
    intersectingAlerts,
    peakCape24h,
    peakGust24hKmh,
  };
}
