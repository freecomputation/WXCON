import { describe, expect, it } from 'vitest';
import { computeModelConsensus, normalizeMultiModelForecast } from '../modelAlign';

describe('normalizeMultiModelForecast & computeModelConsensus', () => {
  it('aligns multiple models and handles missing regional HRRR outside CONUS', () => {
    const aligned = normalizeMultiModelForecast({
      latitude: 51.5,
      longitude: -0.12,
      elevation: 15,
      hourly: {
        time: ['2026-12-15T00:00', '2026-12-15T01:00'],
        temperature_2m_ecmwf_ifs025: [10, 11],
        temperature_2m_gfs_global: [12, 13],
        temperature_2m_icon_seamless: [9, 10],
        wind_gusts_10m_ecmwf_ifs025: [25, 30],
        wind_gusts_10m_gfs_global: [35, 40],
        wind_gusts_10m_icon_seamless: [20, 22],
        precipitation_ecmwf_ifs025: [0.5, 1.0],
        precipitation_gfs_global: [0.0, 0.2],
        precipitation_icon_seamless: [0.2, 0.4],
      },
    });

    expect(aligned.models.ncep_hrrr_conus.available).toBe(false);
    expect(aligned.hrrrCutoffIndex).toBe(-1);
    expect(aligned.models.ecmwf_ifs025.available).toBe(true);
    expect(aligned.models.gfs_global.points[1].tempC).toBe(13);

    const rows = computeModelConsensus(aligned, 48);
    const ecmwf = rows.find((r) => r.modelId === 'ecmwf_ifs025')!;
    const gfs = rows.find((r) => r.modelId === 'gfs_global')!;
    const hrrr = rows.find((r) => r.modelId === 'ncep_hrrr_conus')!;

    expect(hrrr.available).toBe(false);
    expect(ecmwf.maxTempC).toBe(11);
    expect(ecmwf.tempDeltaFromConsensusC).toBe(0); // median of [10, 11, 13] is 11
    expect(gfs.tempDeltaFromConsensusC).toBe(2);
    expect(ecmwf.totalPrecipMm).toBeCloseTo(1.5, 5);
  });

  it('tracks HRRR horizon cutoff accurately when HRRR ends before global models', () => {
    const aligned = normalizeMultiModelForecast({
      latitude: 35.2,
      longitude: -97.4,
      hourly: {
        time: ['t0', 't1', 't2', 't3'],
        temperature_2m_ncep_hrrr_conus: [20, 21, null, null],
        temperature_2m_gfs_global: [19, 20, 22, 23],
      },
    });

    expect(aligned.models.ncep_hrrr_conus.available).toBe(true);
    expect(aligned.hrrrCutoffIndex).toBe(1);
  });
});
