import type { NwsAlertCollection } from '../types/weather';

const DEFAULT_NWS_ALERTS_URL = 'https://api.weather.gov/alerts/active?status=actual';

/**
 * Fetches live US NWS active CAP alert polygons in GeoJSON format.
 * Supports an optional user-configured CORS/User-Agent relay prefix if set.
 */
export async function fetchNwsActiveAlerts(
  proxyBaseUrl?: string,
  signal?: AbortSignal,
): Promise<NwsAlertCollection> {
  const targetUrl = proxyBaseUrl?.trim()
    ? `${proxyBaseUrl.replace(/\/$/, '')}/alerts/active?status=actual`
    : DEFAULT_NWS_ALERTS_URL;

  const res = await fetch(targetUrl, {
    method: 'GET',
    headers: {
      Accept: 'application/geo+json',
    },
    signal,
  });

  if (!res.ok) {
    throw new Error(`NWS Alerts HTTP ${res.status}: ${res.statusText}`);
  }

  const data = (await res.json()) as NwsAlertCollection;
  return {
    type: 'FeatureCollection',
    features: Array.isArray(data.features) ? data.features : [],
    updated: data.updated,
  };
}
