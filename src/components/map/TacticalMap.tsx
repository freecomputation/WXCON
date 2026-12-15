import { useEffect, useMemo, useRef, useState } from 'react';
import maplibregl, { type StyleSpecification } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { buildIemRadarFrames } from '../../api/radar';
import { classifyNwsAlert } from '../../engine/geoMatch';
import { useWxconStore } from '../../store/useWxconStore';
import type { NwpGridPoint, NwsAlertCollection, NwsAlertFeature } from '../../types/weather';

const OPENFREEMAP_DARK_STYLE = 'https://tiles.openfreemap.org/styles/dark';

const FALLBACK_STYLE: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [
    {
      id: 'background',
      type: 'background',
      paint: { 'background-color': '#06090D' },
    },
  ],
};

function customizeDarkStyle(styleJson: StyleSpecification): StyleSpecification {
  const cloned = structuredClone(styleJson);
  if (!Array.isArray(cloned.layers)) return cloned;

  cloned.layers = cloned.layers
    .filter((layer) => !layer.id.includes('poi'))
    .map((layer) => {
      if (layer.id === 'background' && layer.type === 'background') {
        return {
          ...layer,
          paint: { ...layer.paint, 'background-color': '#06090D' },
        };
      }
      if (layer.type === 'fill' && layer.id.includes('water')) {
        return {
          ...layer,
          paint: { ...layer.paint, 'fill-color': '#091018' },
        };
      }
      if (layer.type === 'line' && layer.id.includes('boundary')) {
        return {
          ...layer,
          paint: {
            ...layer.paint,
            'line-color': '#2B3F54',
            'line-opacity': 0.85,
          },
        };
      }
      return layer;
    });

  return cloned;
}

function buildGraticuleGeoJson(zoom: number): GeoJSON.FeatureCollection {
  const step = zoom < 3.5 ? 15 : zoom < 5.5 ? 5 : zoom < 8 ? 2 : 1;
  const features: GeoJSON.Feature[] = [];

  for (let lon = -180; lon <= 180; lon += step) {
    features.push({
      type: 'Feature',
      properties: { kind: 'meridian', value: lon },
      geometry: {
        type: 'LineString',
        coordinates: [
          [lon, -80],
          [lon, 80],
        ],
      },
    });
  }

  for (let lat = -75; lat <= 75; lat += step) {
    features.push({
      type: 'Feature',
      properties: { kind: 'parallel', value: lat },
      geometry: {
        type: 'LineString',
        coordinates: [
          [-180, lat],
          [180, lat],
        ],
      },
    });
  }

  return { type: 'FeatureCollection', features };
}

function buildWindGridGeoJson(points: NwpGridPoint[], zoom: number): GeoJSON.FeatureCollection {
  const scaleDeg = Math.max(0.25, 4.8 / Math.pow(2, Math.max(0, zoom - 3)));
  const features: GeoJSON.Feature[] = [];

  for (const pt of points) {
    const speed = pt.windSpeedKmh ?? 0;
    const dirDeg = pt.windDirDeg ?? 0;
    // Meteorological wind direction is where wind comes FROM; arrow points DOWNWIND (+180 deg)
    const toRad = ((dirDeg + 180) * Math.PI) / 180;
    const len = scaleDeg * Math.min(1.5, Math.max(0.35, speed / 45));
    const endLon = pt.lon + Math.sin(toRad) * len;
    const endLat = pt.lat + Math.cos(toRad) * len * 0.82;

    features.push({
      type: 'Feature',
      properties: {
        kind: 'vector',
        speedKmh: speed,
        capeJkg: pt.capeJkg ?? 0,
      },
      geometry: {
        type: 'LineString',
        coordinates: [
          [pt.lon, pt.lat],
          [endLon, endLat],
        ],
      },
    });

    features.push({
      type: 'Feature',
      properties: {
        kind: 'node',
        speedKmh: speed,
        capeJkg: pt.capeJkg ?? 0,
        label: `${Math.round(speed * 0.621371)}mph`,
      },
      geometry: {
        type: 'Point',
        coordinates: [pt.lon, pt.lat],
      },
    });
  }

  return { type: 'FeatureCollection', features };
}

interface TacticalMapProps {
  alertsData?: NwsAlertCollection;
  nwpGridPoints?: NwpGridPoint[];
  threatColor: string;
}

export function TacticalMap({
  alertsData,
  nwpGridPoints = [],
  threatColor,
}: TacticalMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const targetMarkerRef = useRef<maplibregl.Marker | null>(null);
  const [mapReady, setMapReady] = useState(false);

  const radarFrames = useMemo(() => buildIemRadarFrames(), []);

  const target = useWxconStore((s) => s.target);
  const viewport = useWxconStore((s) => s.viewport);
  const layers = useWxconStore((s) => s.layers);
  const radarFrameIndex = useWxconStore((s) => s.radarFrameIndex);
  const radarPlaying = useWxconStore((s) => s.radarPlaying);
  const radarPlaybackMs = useWxconStore((s) => s.radarPlaybackMs);
  const radarOpacity = useWxconStore((s) => s.radarOpacity);

  const setTarget = useWxconStore((s) => s.setTarget);
  const setViewport = useWxconStore((s) => s.setViewport);
  const setMapBounds = useWxconStore((s) => s.setMapBounds);
  const setCursorCoord = useWxconStore((s) => s.setCursorCoord);
  const setSelectedAlert = useWxconStore((s) => s.setSelectedAlert);
  const stepRadarFrame = useWxconStore((s) => s.stepRadarFrame);

  // Initialize MapLibre once
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let cancelled = false;
    let map: maplibregl.Map | null = null;

    async function initMap() {
      let style: StyleSpecification = FALLBACK_STYLE;
      try {
        const res = await fetch(OPENFREEMAP_DARK_STYLE);
        if (res.ok) {
          const json = (await res.json()) as StyleSpecification;
          style = customizeDarkStyle(json);
        }
      } catch {
        style = FALLBACK_STYLE;
      }

      if (cancelled || !containerRef.current) return;

      const initialViewport = useWxconStore.getState().viewport;
      map = new maplibregl.Map({
        container: containerRef.current,
        style,
        center: [initialViewport.lon, initialViewport.lat],
        zoom: initialViewport.zoom,
        minZoom: 1.5,
        maxZoom: 14,
        attributionControl: false,
      });

      map.addControl(new maplibregl.NavigationControl({ showCompass: true }), 'top-right');
      map.addControl(
        new maplibregl.AttributionControl({
          compact: true,
          customAttribution: 'Open-Meteo (CC BY 4.0) • NOAA/NWS • IEM NEXRAD',
        }),
        'bottom-left',
      );

      map.on('load', () => {
        if (!map || cancelled) return;

        // 1. Lat/Lon Graticule Source & Layer
        map.addSource('wxcon-graticule', {
          type: 'geojson',
          data: buildGraticuleGeoJson(map.getZoom()),
        });
        map.addLayer({
          id: 'wxcon-graticule-line',
          type: 'line',
          source: 'wxcon-graticule',
          paint: {
            'line-color': '#182432',
            'line-width': 0.8,
            'line-dasharray': [3, 4],
            'line-opacity': 0.75,
          },
        });

        // 2. 11-Frame IEM NEXRAD Mosaic Layers (pre-registered for flicker-free scrubbing)
        radarFrames.forEach((frame, idx) => {
          map!.addSource(frame.id, {
            type: 'raster',
            tiles: [frame.tileUrl],
            tileSize: 256,
            attribution: 'IEM NEXRAD',
          });
          map!.addLayer({
            id: `${frame.id}-layer`,
            type: 'raster',
            source: frame.id,
            paint: {
              'raster-opacity': idx === useWxconStore.getState().radarFrameIndex ? 0.72 : 0,
              'raster-fade-duration': 0,
            },
          });
        });

        // 3. NWS CAP Alert Polygons
        map.addSource('wxcon-nws-alerts', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: [] },
        });
        map.addLayer({
          id: 'wxcon-nws-alerts-fill',
          type: 'fill',
          source: 'wxcon-nws-alerts',
          paint: {
            'fill-color': ['coalesce', ['get', '_wxColor'], '#38BDF8'],
            'fill-opacity': 0.16,
          },
        });
        map.addLayer({
          id: 'wxcon-nws-alerts-outline',
          type: 'line',
          source: 'wxcon-nws-alerts',
          paint: {
            'line-color': ['coalesce', ['get', '_wxColor'], '#38BDF8'],
            'line-width': 1.6,
            'line-opacity': 0.9,
          },
        });

        // 4. NWP Wind Vector Grid Overlay (AGPL-3.0 clean GeoJSON)
        map.addSource('wxcon-nwp-wind', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: [] },
        });
        map.addLayer({
          id: 'wxcon-nwp-wind-vectors',
          type: 'line',
          source: 'wxcon-nwp-wind',
          filter: ['==', ['get', 'kind'], 'vector'],
          paint: {
            'line-color': [
              'interpolate',
              ['linear'],
              ['get', 'speedKmh'],
              0,
              '#38BDF8',
              35,
              '#10B981',
              60,
              '#F59E0B',
              90,
              '#F43F5E',
            ],
            'line-width': 2.2,
            'line-opacity': 0.9,
          },
        });
        map.addLayer({
          id: 'wxcon-nwp-wind-nodes',
          type: 'circle',
          source: 'wxcon-nwp-wind',
          filter: ['==', ['get', 'kind'], 'node'],
          paint: {
            'circle-radius': 3,
            'circle-color': '#E2E8F0',
            'circle-stroke-color': '#06090D',
            'circle-stroke-width': 1,
          },
        });

        // Bounds & graticule update helper
        const bounds = map.getBounds();
        setMapBounds([bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()]);

        // Target lock marker
        const markerEl = document.createElement('div');
        markerEl.className = 'wxcon-target-reticle';
        markerEl.innerHTML = `
          <div style="position:relative;width:28px;height:28px;pointer-events:none;">
            <div style="position:absolute;inset:0;border:1.5px solid #38BDF8;border-radius:9999px;opacity:0.85;box-shadow:0 0 12px rgba(56,189,248,0.45);"></div>
            <div style="position:absolute;left:50%;top:-6px;width:1px;height:10px;background:#38BDF8;transform:translateX(-50%);"></div>
            <div style="position:absolute;left:50%;bottom:-6px;width:1px;height:10px;background:#38BDF8;transform:translateX(-50%);"></div>
            <div style="position:absolute;top:50%;left:-6px;height:1px;width:10px;background:#38BDF8;transform:translateY(-50%);"></div>
            <div style="position:absolute;top:50%;right:-6px;height:1px;width:10px;background:#38BDF8;transform:translateY(-50%);"></div>
            <div style="position:absolute;left:50%;top:50%;width:4px;height:4px;background:#F8FAFC;border-radius:9999px;transform:translate(-50%,-50%);"></div>
          </div>
        `;
        const initTarget = useWxconStore.getState().target;
        targetMarkerRef.current = new maplibregl.Marker({ element: markerEl, anchor: 'center' })
          .setLngLat([initTarget.lon, initTarget.lat])
          .addTo(map);

        mapRef.current = map;
        setMapReady(true);
      });

      map.on('mousemove', (e) => {
        setCursorCoord({ lat: e.lngLat.lat, lon: e.lngLat.lng });
      });
      map.on('mouseleave', () => setCursorCoord(null));

      map.on('mouseenter', 'wxcon-nws-alerts-fill', () => {
        if (map) map.getCanvas().style.cursor = 'pointer';
      });
      map.on('mouseleave', 'wxcon-nws-alerts-fill', () => {
        if (map) map.getCanvas().style.cursor = 'crosshair';
      });

      map.on('click', (e) => {
        if (!map) return;
        const alertHits = map.queryRenderedFeatures(e.point, {
          layers: ['wxcon-nws-alerts-fill'],
        });

        if (alertHits.length > 0 && alertHits[0].properties?._wxAlertId) {
          const alertId = String(alertHits[0].properties._wxAlertId);
          const found = alertsDataRef.current?.features.find((f) => f.id === alertId);
          if (found) {
            setSelectedAlert(found);
            return;
          }
        }

        const lat = e.lngLat.lat;
        const lon = e.lngLat.lng;
        setTarget({
          lat,
          lon,
          label: `LOCK ${Math.abs(lat).toFixed(2)}°${lat >= 0 ? 'N' : 'S'} ${Math.abs(lon).toFixed(2)}°${lon >= 0 ? 'E' : 'W'}`,
        });
      });

      map.on('moveend', () => {
        if (!map) return;
        const c = map.getCenter();
        const z = map.getZoom();
        setViewport({ lat: c.lat, lon: c.lng, zoom: z });
        const b = map.getBounds();
        setMapBounds([b.getWest(), b.getSouth(), b.getEast(), b.getNorth()]);
        const gratSrc = map.getSource('wxcon-graticule') as maplibregl.GeoJSONSource | undefined;
        gratSrc?.setData(buildGraticuleGeoJson(z));
      });

      map.getCanvas().style.cursor = 'crosshair';
    }

    initMap();

    const resizeObserver = new ResizeObserver(() => {
      mapRef.current?.resize();
    });
    resizeObserver.observe(el);

    return () => {
      cancelled = true;
      resizeObserver.disconnect();
      targetMarkerRef.current?.remove();
      map?.remove();
      mapRef.current = null;
      setMapReady(false);
    };
  }, [radarFrames, setCursorCoord, setMapBounds, setSelectedAlert, setTarget, setViewport]);

  // Keep latest alerts accessible inside click handler
  const alertsDataRef = useRef<NwsAlertCollection | undefined>(alertsData);
  useEffect(() => {
    alertsDataRef.current = alertsData;
  }, [alertsData]);

  // Sync Target Reticle position & color
  useEffect(() => {
    const marker = targetMarkerRef.current;
    if (!marker) return;
    marker.setLngLat([target.lon, target.lat]);
    const ring = marker.getElement().querySelector('div > div') as HTMLDivElement | null;
    if (ring) {
      ring.style.borderColor = threatColor;
      ring.style.boxShadow = `0 0 14px ${threatColor}80`;
    }
  }, [target.lat, target.lon, threatColor, mapReady]);

  // Fly map when viewport changes externally (e.g. Command Palette or Alert jump)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const c = map.getCenter();
    const z = map.getZoom();
    const dist = Math.hypot(c.lat - viewport.lat, c.lng - viewport.lon);
    if (dist > 0.01 || Math.abs(z - viewport.zoom) > 0.15) {
      map.flyTo({
        center: [viewport.lon, viewport.lat],
        zoom: viewport.zoom,
        duration: 850,
      });
    }
  }, [viewport.lat, viewport.lon, viewport.zoom, mapReady]);

  // Sync Radar visibility, active frame, and opacity
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    radarFrames.forEach((frame, idx) => {
      const layerId = `${frame.id}-layer`;
      if (!map.getLayer(layerId)) return;
      map.setLayoutProperty(layerId, 'visibility', layers.radar ? 'visible' : 'none');
      map.setPaintProperty(
        layerId,
        'raster-opacity',
        layers.radar && idx === radarFrameIndex ? radarOpacity : 0,
      );
    });
  }, [layers.radar, radarFrameIndex, radarOpacity, radarFrames, mapReady]);

  // Radar playback timer
  useEffect(() => {
    if (!radarPlaying) return;
    const id = window.setInterval(() => {
      stepRadarFrame(1, radarFrames.length);
    }, radarPlaybackMs);
    return () => window.clearInterval(id);
  }, [radarPlaying, radarPlaybackMs, radarFrames.length, stepRadarFrame]);

  // Sync Graticule visibility
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !map.getLayer('wxcon-graticule-line')) return;
    map.setLayoutProperty(
      'wxcon-graticule-line',
      'visibility',
      layers.graticule ? 'visible' : 'none',
    );
  }, [layers.graticule, mapReady]);

  // Sync NWS Alert Polygons
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const src = map.getSource('wxcon-nws-alerts') as maplibregl.GeoJSONSource | undefined;
    if (!src) return;

    const featuresWithMeta: NwsAlertFeature[] = (alertsData?.features ?? [])
      .filter((f) => f.geometry !== null)
      .map((f) => ({
        ...f,
        properties: {
          ...f.properties,
          _wxAlertId: f.id,
          _wxColor: classifyNwsAlert(f).color,
        },
      }));

    src.setData({
      type: 'FeatureCollection',
      features: featuresWithMeta as unknown as GeoJSON.Feature[],
    });

    const vis = layers.alerts ? 'visible' : 'none';
    if (map.getLayer('wxcon-nws-alerts-fill')) {
      map.setLayoutProperty('wxcon-nws-alerts-fill', 'visibility', vis);
    }
    if (map.getLayer('wxcon-nws-alerts-outline')) {
      map.setLayoutProperty('wxcon-nws-alerts-outline', 'visibility', vis);
    }
  }, [alertsData, layers.alerts, mapReady]);

  // Sync NWP Wind Vectors
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const src = map.getSource('wxcon-nwp-wind') as maplibregl.GeoJSONSource | undefined;
    if (!src) return;

    const vis = layers.nwpWindGrid ? 'visible' : 'none';
    if (map.getLayer('wxcon-nwp-wind-vectors')) {
      map.setLayoutProperty('wxcon-nwp-wind-vectors', 'visibility', vis);
    }
    if (map.getLayer('wxcon-nwp-wind-nodes')) {
      map.setLayoutProperty('wxcon-nwp-wind-nodes', 'visibility', vis);
    }
    if (layers.nwpWindGrid && nwpGridPoints.length > 0) {
      src.setData(buildWindGridGeoJson(nwpGridPoints, map.getZoom()));
    }
  }, [layers.nwpWindGrid, nwpGridPoints, mapReady]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#06090D]">
      <div ref={containerRef} className="h-full w-full" />
      <div className="wxcon-scanlines pointer-events-none absolute inset-0" />
    </div>
  );
}
