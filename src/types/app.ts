export type UnitPreset = 'us' | 'met' | 'si';

export type WxconLevel = 1 | 2 | 3 | 4 | 5;

export type ModelId =
  | 'ncep_hrrr_conus'
  | 'ecmwf_ifs025'
  | 'gfs_global'
  | 'icon_seamless';

export type EnsembleModelId =
  | 'gfs_seamless'
  | 'ecmwf_ifs025_ensemble'
  | 'icon_seamless';

export interface ModelMeta {
  id: ModelId;
  shortName: string;
  name: string;
  agency: string;
  resolution: string;
  horizonHours: number;
  color: string;
}

export const DETERMINISTIC_MODELS: ModelMeta[] = [
  {
    id: 'ncep_hrrr_conus',
    shortName: 'HRRR',
    name: 'HRRR CONUS',
    agency: 'NOAA / NCEP',
    resolution: '3 km',
    horizonHours: 48,
    color: '#38BDF8',
  },
  {
    id: 'ecmwf_ifs025',
    shortName: 'ECMWF',
    name: 'ECMWF IFS',
    agency: 'ECMWF',
    resolution: '0.25°',
    horizonHours: 240,
    color: '#F59E0B',
  },
  {
    id: 'gfs_global',
    shortName: 'GFS',
    name: 'GFS Global',
    agency: 'NOAA / NCEP',
    resolution: '0.25°',
    horizonHours: 240,
    color: '#10B981',
  },
  {
    id: 'icon_seamless',
    shortName: 'ICON',
    name: 'ICON Seamless',
    agency: 'DWD',
    resolution: '11 km',
    horizonHours: 180,
    color: '#A855F7',
  },
];

export interface LayerVisibility {
  radar: boolean;
  alerts: boolean;
  graticule: boolean;
  nwpWindGrid: boolean;
}

export interface TargetCoordinate {
  lat: number;
  lon: number;
  label: string;
}

export interface MapViewportState {
  lat: number;
  lon: number;
  zoom: number;
}
