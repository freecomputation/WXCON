import { describe, expect, it } from 'vitest';
import {
  computeEnsembleDivergenceIndex,
  computePercentile,
  extractEnsembleQuantiles,
  normalizeEnsembleResponse,
} from '../quantiles';

describe('computePercentile', () => {
  it('interpolates quantiles accurately on sorted arrays', () => {
    const arr = [10, 20, 30, 40, 50];
    expect(computePercentile(arr, 0)).toBe(10);
    expect(computePercentile(arr, 0.25)).toBe(20);
    expect(computePercentile(arr, 0.5)).toBe(30);
    expect(computePercentile(arr, 0.75)).toBe(40);
    expect(computePercentile(arr, 1)).toBe(50);
  });

  it('handles single-element and empty arrays safely', () => {
    expect(computePercentile([], 0.5)).toBeNull();
    expect(computePercentile([42], 0.9)).toBe(42);
  });
});

describe('extractEnsembleQuantiles', () => {
  it('computes P10/P50/P90 and spread while ignoring nulls', () => {
    const points = extractEnsembleQuantiles(
      {
        time: ['2026-12-15T00:00', '2026-12-15T01:00'],
        temperature_2m: [10, null],
        temperature_2m_member01: [12, 5],
        temperature_2m_member02: [14, 7],
        temperature_2m_member03: [16, null],
        temperature_2m_member04: [18, 9],
      },
      'temperature_2m',
    );

    expect(points).toHaveLength(2);
    expect(points[0].memberCount).toBe(5);
    expect(points[0].min).toBe(10);
    expect(points[0].max).toBe(18);
    expect(points[0].p50).toBe(14);
    expect(points[0].p10).toBeCloseTo(10.8, 5);
    expect(points[0].p90).toBeCloseTo(17.2, 5);
    expect(points[0].spread).toBeCloseTo(6.4, 5);

    expect(points[1].memberCount).toBe(3);
    expect(points[1].p50).toBe(7);
  });

  it('normalizes ensemble response and clamps divergence index between 0 and 100', () => {
    const bundle = normalizeEnsembleResponse(
      {
        latitude: 35.2,
        longitude: -97.4,
        hourly: {
          time: ['2026-12-15T00:00'],
          temperature_2m_member01: [0],
          temperature_2m_member02: [20],
          precipitation_member01: [0],
          precipitation_member02: [10],
          wind_gusts_10m_member01: [10],
          wind_gusts_10m_member02: [80],
        },
      },
      'ecmwf_ifs025_ensemble',
    );

    expect(bundle.divergenceIndex).toBe(100);
    expect(computeEnsembleDivergenceIndex([], [], [])).toBe(0);
  });
});
