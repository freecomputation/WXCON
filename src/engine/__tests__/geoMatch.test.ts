import { describe, expect, it } from 'vitest';
import type { NwsAlertFeature } from '../../types/weather';
import {
  classifyNwsAlert,
  findIntersectingAlerts,
  getGeometryBounds,
  isPointInPolygonRings,
} from '../geoMatch';

const boxSquare: number[][][] = [
  [
    [-98, 35],
    [-97, 35],
    [-97, 36],
    [-98, 36],
    [-98, 35],
  ],
];

const boxWithHole: number[][][] = [
  boxSquare[0],
  [
    [-97.6, 35.4],
    [-97.4, 35.4],
    [-97.4, 35.6],
    [-97.6, 35.6],
    [-97.6, 35.4],
  ],
];

function makeAlert(event: string, geometry: NwsAlertFeature['geometry']): NwsAlertFeature {
  return {
    id: `alert-${event}`,
    type: 'Feature',
    geometry,
    properties: {
      id: `alert-${event}`,
      event,
      headline: event,
      severity: 'Severe',
      certainty: 'Observed',
      urgency: 'Immediate',
      areaDesc: 'Central OK',
      senderName: 'NWS Norman OK',
      sent: '2026-12-15T00:00:00Z',
      effective: '2026-12-15T00:00:00Z',
      onset: null,
      expires: '2026-12-15T01:00:00Z',
      ends: null,
      status: 'Actual',
      messageType: 'Alert',
      description: 'Test alert',
      instruction: null,
    },
  };
}

describe('geoMatch polygon intersection and alert classification', () => {
  it('respects outer rings and exclusion holes', () => {
    expect(isPointInPolygonRings(-97.5, 35.5, boxSquare)).toBe(true);
    expect(isPointInPolygonRings(-97.5, 35.5, boxWithHole)).toBe(false);
    expect(isPointInPolygonRings(-97.8, 35.2, boxWithHole)).toBe(true);
  });

  it('finds intersecting alerts across Polygon and MultiPolygon', () => {
    const tor = makeAlert('Tornado Warning', { type: 'Polygon', coordinates: boxSquare });
    const svr = makeAlert('Severe Thunderstorm Warning', {
      type: 'MultiPolygon',
      coordinates: [
        [
          [
            [-96, 35],
            [-95, 35],
            [-95, 36],
            [-96, 36],
            [-96, 35],
          ],
        ],
      ],
    });

    const hits = findIntersectingAlerts(35.5, -97.5, [tor, svr]);
    expect(hits).toHaveLength(1);
    expect(hits[0].properties.event).toBe('Tornado Warning');
    expect(classifyNwsAlert(tor).tier).toBe('emergency');
    expect(classifyNwsAlert(svr).tier).toBe('warning');
    expect(getGeometryBounds(tor.geometry)).toEqual([-98, 35, -97, 36]);
  });
});
