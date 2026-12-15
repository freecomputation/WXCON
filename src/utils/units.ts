import type { UnitPreset } from '../types/app';

export interface UnitSpec {
  tempUnit: '°F' | '°C';
  windUnit: 'mph' | 'kt' | 'm/s';
  precipUnit: 'in' | 'mm';
  pressureUnit: 'inHg' | 'hPa';
  heightUnit: 'dam' | 'm';
}

export function getUnitSpec(preset: UnitPreset): UnitSpec {
  switch (preset) {
    case 'us':
      return {
        tempUnit: '°F',
        windUnit: 'mph',
        precipUnit: 'in',
        pressureUnit: 'inHg',
        heightUnit: 'dam',
      };
    case 'met':
      return {
        tempUnit: '°C',
        windUnit: 'kt',
        precipUnit: 'mm',
        pressureUnit: 'hPa',
        heightUnit: 'dam',
      };
    case 'si':
      return {
        tempUnit: '°C',
        windUnit: 'm/s',
        precipUnit: 'mm',
        pressureUnit: 'hPa',
        heightUnit: 'm',
      };
  }
}

export function convertTempFromC(celsius: number | null, preset: UnitPreset): number | null {
  if (celsius === null || Number.isNaN(celsius)) return null;
  return preset === 'us' ? celsius * 1.8 + 32 : celsius;
}

export function convertWindFromKmh(kmh: number | null, preset: UnitPreset): number | null {
  if (kmh === null || Number.isNaN(kmh)) return null;
  switch (preset) {
    case 'us':
      return kmh * 0.621371;
    case 'met':
      return kmh * 0.539957;
    case 'si':
      return kmh / 3.6;
  }
}

export function convertPrecipFromMm(mm: number | null, preset: UnitPreset): number | null {
  if (mm === null || Number.isNaN(mm)) return null;
  return preset === 'us' ? mm / 25.4 : mm;
}

export function convertPressureFromHpa(hpa: number | null, preset: UnitPreset): number | null {
  if (hpa === null || Number.isNaN(hpa)) return null;
  return preset === 'us' ? hpa * 0.02953 : hpa;
}

export function convertHeightFromMeters(meters: number | null, preset: UnitPreset): number | null {
  if (meters === null || Number.isNaN(meters)) return null;
  return preset === 'si' ? meters : meters / 10; // geopotential decameters (dam) for 500 hPa charts
}

export function formatCoord(lat: number, lon: number): string {
  const latStr = `${Math.abs(lat).toFixed(4)}°${lat >= 0 ? 'N' : 'S'}`;
  const lonStr = `${Math.abs(lon).toFixed(4)}°${lon >= 0 ? 'E' : 'W'}`;
  return `${latStr} ${lonStr}`;
}

export function formatUtcTimestamp(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(d.getTime())) return '---- -- -- --:--Z';
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  const h = String(d.getUTCHours()).padStart(2, '0');
  const min = String(d.getUTCMinutes()).padStart(2, '0');
  return `${y}-${m}-${day} ${h}:${min}Z`;
}
