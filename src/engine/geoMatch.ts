import type { GeoJsonPolygonGeometry, NwsAlertFeature } from '../types/weather';

/**
 * Ray-casting check for whether [lon, lat] lies inside a single linear ring.
 */
export function isPointInRing(lon: number, lat: number, ring: number[][]): boolean {
  if (ring.length < 3) return false;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];

    const intersects =
      yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi + 0.0) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

/**
 * Checks whether [lon, lat] lies inside a polygon defined by an outer ring and optional holes.
 */
export function isPointInPolygonRings(lon: number, lat: number, rings: number[][][]): boolean {
  if (rings.length === 0) return false;
  if (!isPointInRing(lon, lat, rings[0])) return false;
  for (let i = 1; i < rings.length; i += 1) {
    if (isPointInRing(lon, lat, rings[i])) return false;
  }
  return true;
}

export function isPointInGeometry(
  lon: number,
  lat: number,
  geometry: GeoJsonPolygonGeometry | null,
): boolean {
  if (!geometry) return false;
  if (geometry.type === 'Polygon') {
    return isPointInPolygonRings(lon, lat, geometry.coordinates);
  }
  if (geometry.type === 'MultiPolygon') {
    return geometry.coordinates.some((poly) => isPointInPolygonRings(lon, lat, poly));
  }
  return false;
}

export function findIntersectingAlerts(
  lat: number,
  lon: number,
  alerts: NwsAlertFeature[],
): NwsAlertFeature[] {
  return alerts.filter((feature) => isPointInGeometry(lon, lat, feature.geometry));
}

export interface AlertVisualCategory {
  tier: 'emergency' | 'warning' | 'watch' | 'advisory';
  color: string;
  priority: number;
}

/**
 * Maps NWS event strings & severity into consistent tactical radar/HUD classification colors.
 */
export function classifyNwsAlert(feature: NwsAlertFeature): AlertVisualCategory {
  const event = (feature.properties.event || '').toLowerCase();
  const headline = (feature.properties.headline || '').toLowerCase();
  const desc = (feature.properties.description || '').toLowerCase();
  const severity = (feature.properties.severity || '').toLowerCase();

  const isPds =
    headline.includes('particularly dangerous situation') ||
    desc.includes('particularly dangerous situation');
  const isTornadoEmergency =
    event.includes('tornado warning') ||
    headline.includes('tornado emergency') ||
    desc.includes('flash flood emergency') ||
    (event.includes('tornado watch') && isPds);

  if (isTornadoEmergency) {
    return { tier: 'emergency', color: '#F43F5E', priority: 100 };
  }

  if (
    event.includes('warning') ||
    severity === 'extreme' ||
    (severity === 'severe' && !event.includes('watch'))
  ) {
    return { tier: 'warning', color: '#EF4444', priority: 80 };
  }

  if (event.includes('watch')) {
    return { tier: 'watch', color: '#F59E0B', priority: 60 };
  }

  return { tier: 'advisory', color: '#38BDF8', priority: 30 };
}

/**
 * Returns the [minLon, minLat, maxLon, maxLat] bounding box of a GeoJSON alert geometry.
 */
export function getGeometryBounds(
  geometry: GeoJsonPolygonGeometry | null,
): [number, number, number, number] | null {
  if (!geometry) return null;
  let minLon = Infinity;
  let minLat = Infinity;
  let maxLon = -Infinity;
  let maxLat = -Infinity;

  const visitRing = (ring: number[][]) => {
    for (const [lon, lat] of ring) {
      if (lon < minLon) minLon = lon;
      if (lon > maxLon) maxLon = lon;
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
    }
  };

  if (geometry.type === 'Polygon') {
    geometry.coordinates.forEach(visitRing);
  } else {
    geometry.coordinates.forEach((poly) => poly.forEach(visitRing));
  }

  if (!Number.isFinite(minLon)) return null;
  return [minLon, minLat, maxLon, maxLat];
}
