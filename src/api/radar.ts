export interface RadarFrame {
  id: string;
  token: string;
  label: string;
  offsetMinutes: number;
  tileUrl: string;
}

const FRAME_OFFSETS = [-50, -45, -40, -35, -30, -25, -20, -15, -10, -5, 0] as const;

/**
 * Generates the 11 rolling 5-minute IEM CONUS NEXRAD composite frames.
 * Uses CORS-enabled Iowa Environmental Mesonet XYZ tiles.
 */
export function buildIemRadarFrames(): RadarFrame[] {
  return FRAME_OFFSETS.map((offset) => {
    const token =
      offset === 0 ? '900913' : `900913-m${String(Math.abs(offset)).padStart(2, '0')}m`;
    const label = offset === 0 ? 'LIVE (T-00m)' : `T${offset}m`;
    return {
      id: `iem-radar-${token}`,
      token,
      label,
      offsetMinutes: offset,
      tileUrl: `https://mesonet.agron.iastate.edu/cache/tile.py/1.0.0/nexrad-n0q-${token}/{z}/{x}/{y}.png`,
    };
  });
}

export const NOAA_WMS_BASE_REFLECTIVITY =
  'https://mapservices.weather.noaa.gov/raster/services/radar/radar_base_reflectivity/MapServer/WMSServer?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&FORMAT=image/png&TRANSPARENT=true&LAYERS=0&CRS=EPSG:3857&STYLES=&WIDTH=256&HEIGHT=256&BBOX={bbox-epsg-3857}';
