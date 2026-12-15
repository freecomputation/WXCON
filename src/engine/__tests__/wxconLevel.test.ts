import { describe, expect, it } from 'vitest';
import type { NwsAlertFeature } from '../../types/weather';
import { normalizeMultiModelForecast } from '../modelAlign';
import { evaluateWxconLevel } from '../wxconLevel';

function makeAlert(event: string): NwsAlertFeature {
  return {
    id: event,
    type: 'Feature',
    geometry: {
      type: 'Polygon',
      coordinates: [
        [
          [-98, 35],
          [-97, 35],
          [-97, 36],
          [-98, 36],
          [-98, 35],
        ],
      ],
    },
    properties: {
      id: event,
      event,
      headline: event,
      severity: 'Severe',
      certainty: 'Likely',
      urgency: 'Immediate',
      areaDesc: 'Cleveland County, OK',
      senderName: 'NWS Norman',
      sent: '2026-12-15T00:00:00Z',
      effective: '2026-12-15T00:00:00Z',
      onset: null,
      expires: '2026-12-15T01:00:00Z',
      ends: null,
      status: 'Actual',
      messageType: 'Alert',
      description: 'Test',
      instruction: null,
    },
  };
}

describe('evaluateWxconLevel', () => {
  it('returns WXCON-5 NOMINAL when clear and benign', () => {
    const res = evaluateWxconLevel({ lat: 35.5, lon: -97.5, alerts: [] });
    expect(res.level).toBe(5);
    expect(res.label).toBe('NOMINAL');
  });

  it('escalates to WXCON-1 on Tornado Warning polygon intersection', () => {
    const res = evaluateWxconLevel({
      lat: 35.5,
      lon: -97.5,
      alerts: [makeAlert('Tornado Warning')],
    });
    expect(res.level).toBe(1);
    expect(res.label).toBe('EMERGENCY');
    expect(res.intersectingAlerts).toHaveLength(1);
  });

  it('escalates to WXCON-3 on strong convective CAPE + 500hPa flow without alerts', () => {
    const forecast = normalizeMultiModelForecast({
      latitude: 35.5,
      longitude: -97.5,
      hourly: {
        time: ['2026-12-15T21:00'],
        temperature_2m_ncep_hrrr_conus: [28],
        cape_ncep_hrrr_conus: [2400],
        convective_inhibition_ncep_hrrr_conus: [-15],
        wind_speed_500hPa_ncep_hrrr_conus: [85],
      },
    });

    const res = evaluateWxconLevel({
      lat: 35.5,
      lon: -97.5,
      alerts: [],
      forecast,
    });

    expect(res.level).toBe(3);
    expect(res.label).toBe('WATCH');
  });
});
