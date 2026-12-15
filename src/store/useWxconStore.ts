import { create } from 'zustand';
import type {
  EnsembleModelId,
  LayerVisibility,
  MapViewportState,
  ModelId,
  TargetCoordinate,
  UnitPreset,
} from '../types/app';
import type { NwsAlertFeature } from '../types/weather';

const DEFAULT_TARGET: TargetCoordinate = {
  lat: 35.2226,
  lon: -97.4395,
  label: 'NORMAN, OK (NSSL SECTOR)',
};

const DEFAULT_VIEWPORT: MapViewportState = {
  lat: 38.5,
  lon: -96.5,
  zoom: 4.1,
};

function parseInitialParams(): {
  target: TargetCoordinate;
  viewport: MapViewportState;
  units: UnitPreset;
  warRoomOpen: boolean;
} {
  if (typeof window === 'undefined') {
    return {
      target: DEFAULT_TARGET,
      viewport: DEFAULT_VIEWPORT,
      units: 'us',
      warRoomOpen: true,
    };
  }

  const params = new URLSearchParams(window.location.search);
  const latParam = Number.parseFloat(params.get('lat') ?? '');
  const lonParam = Number.parseFloat(params.get('lon') ?? '');
  const zoomParam = Number.parseFloat(params.get('z') ?? '');
  const unitsParam = params.get('units');
  const labelParam = params.get('label');
  const warRoomParam = params.get('warroom');

  const hasValidTarget =
    Number.isFinite(latParam) &&
    Number.isFinite(lonParam) &&
    latParam >= -85 &&
    latParam <= 85 &&
    lonParam >= -180 &&
    lonParam <= 180;

  const target: TargetCoordinate = hasValidTarget
    ? {
        lat: latParam,
        lon: lonParam,
        label: labelParam || `${latParam.toFixed(2)}, ${lonParam.toFixed(2)}`,
      }
    : DEFAULT_TARGET;

  const viewport: MapViewportState = {
    lat: hasValidTarget ? latParam : DEFAULT_VIEWPORT.lat,
    lon: hasValidTarget ? lonParam : DEFAULT_VIEWPORT.lon,
    zoom: Number.isFinite(zoomParam) && zoomParam >= 1 && zoomParam <= 16 ? zoomParam : DEFAULT_VIEWPORT.zoom,
  };

  const units: UnitPreset =
    unitsParam === 'met' || unitsParam === 'si' || unitsParam === 'us' ? unitsParam : 'us';

  return {
    target,
    viewport,
    units,
    warRoomOpen: warRoomParam !== '0',
  };
}

function syncUrlParams(state: {
  target: TargetCoordinate;
  viewport: MapViewportState;
  units: UnitPreset;
  warRoomOpen: boolean;
}) {
  if (typeof window === 'undefined') return;
  const params = new URLSearchParams(window.location.search);
  params.set('lat', state.target.lat.toFixed(4));
  params.set('lon', state.target.lon.toFixed(4));
  params.set('z', state.viewport.zoom.toFixed(2));
  params.set('units', state.units);
  params.set('warroom', state.warRoomOpen ? '1' : '0');
  if (state.target.label) {
    params.set('label', state.target.label);
  }
  const nextUrl = `${window.location.pathname}?${params.toString()}`;
  window.history.replaceState(null, '', nextUrl);
}

export interface WxconState {
  target: TargetCoordinate;
  viewport: MapViewportState;
  mapBounds: [number, number, number, number] | null;
  cursorCoord: { lat: number; lon: number } | null;
  units: UnitPreset;
  layers: LayerVisibility;
  visibleModels: Record<ModelId, boolean>;
  ensembleModel: EnsembleModelId;
  radarFrameIndex: number;
  radarPlaying: boolean;
  radarPlaybackMs: number;
  radarOpacity: number;
  warRoomOpen: boolean;
  sidebarOpen: boolean;
  commandPaletteOpen: boolean;
  settingsOpen: boolean;
  selectedAlert: NwsAlertFeature | null;
  hoveredHourIndex: number | null;
  openMeteoBaseUrl: string;
  nwsProxyBaseUrl: string;

  setTarget: (target: TargetCoordinate, recenterMap?: boolean) => void;
  setViewport: (viewport: MapViewportState) => void;
  setMapBounds: (bounds: [number, number, number, number]) => void;
  setCursorCoord: (coord: { lat: number; lon: number } | null) => void;
  setUnits: (units: UnitPreset) => void;
  toggleLayer: (key: keyof LayerVisibility) => void;
  toggleModel: (id: ModelId) => void;
  setEnsembleModel: (id: EnsembleModelId) => void;
  setRadarFrameIndex: (index: number) => void;
  stepRadarFrame: (delta: number, totalFrames: number) => void;
  setRadarPlaying: (playing: boolean) => void;
  setRadarPlaybackMs: (ms: number) => void;
  setRadarOpacity: (opacity: number) => void;
  setWarRoomOpen: (open: boolean) => void;
  setSidebarOpen: (open: boolean) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setSettingsOpen: (open: boolean) => void;
  setSelectedAlert: (alert: NwsAlertFeature | null) => void;
  setHoveredHourIndex: (idx: number | null) => void;
  setCustomEndpoints: (openMeteoBaseUrl: string, nwsProxyBaseUrl: string) => void;
}

const initial = parseInitialParams();

export const useWxconStore = create<WxconState>((set, get) => ({
  target: initial.target,
  viewport: initial.viewport,
  mapBounds: null,
  cursorCoord: null,
  units: initial.units,
  layers: {
    radar: true,
    alerts: true,
    graticule: true,
    nwpWindGrid: false,
  },
  visibleModels: {
    ncep_hrrr_conus: true,
    ecmwf_ifs025: true,
    gfs_global: true,
    icon_seamless: true,
  },
  ensembleModel: 'ecmwf_ifs025_ensemble',
  radarFrameIndex: 10, // LIVE T-00m
  radarPlaying: false,
  radarPlaybackMs: 550,
  radarOpacity: 0.72,
  warRoomOpen: initial.warRoomOpen,
  sidebarOpen: typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  commandPaletteOpen: false,
  settingsOpen: false,
  selectedAlert: null,
  hoveredHourIndex: null,
  openMeteoBaseUrl: '',
  nwsProxyBaseUrl: '',

  setTarget: (target, recenterMap = false) => {
    const nextViewport = recenterMap
      ? { lat: target.lat, lon: target.lon, zoom: Math.max(get().viewport.zoom, 6.2) }
      : get().viewport;
    set({ target, viewport: nextViewport });
    syncUrlParams({
      target,
      viewport: nextViewport,
      units: get().units,
      warRoomOpen: get().warRoomOpen,
    });
  },

  setViewport: (viewport) => {
    set({ viewport });
    syncUrlParams({
      target: get().target,
      viewport,
      units: get().units,
      warRoomOpen: get().warRoomOpen,
    });
  },

  setMapBounds: (mapBounds) => set({ mapBounds }),

  setCursorCoord: (cursorCoord) => set({ cursorCoord }),

  setUnits: (units) => {
    set({ units });
    syncUrlParams({
      target: get().target,
      viewport: get().viewport,
      units,
      warRoomOpen: get().warRoomOpen,
    });
  },

  toggleLayer: (key) =>
    set((s) => ({
      layers: { ...s.layers, [key]: !s.layers[key] },
    })),

  toggleModel: (id) =>
    set((s) => ({
      visibleModels: { ...s.visibleModels, [id]: !s.visibleModels[id] },
    })),

  setEnsembleModel: (ensembleModel) => set({ ensembleModel }),

  setRadarFrameIndex: (radarFrameIndex) => set({ radarFrameIndex }),

  stepRadarFrame: (delta, totalFrames) =>
    set((s) => ({
      radarFrameIndex: (s.radarFrameIndex + delta + totalFrames) % totalFrames,
    })),

  setRadarPlaying: (radarPlaying) => set({ radarPlaying }),

  setRadarPlaybackMs: (radarPlaybackMs) => set({ radarPlaybackMs }),

  setRadarOpacity: (radarOpacity) => set({ radarOpacity }),

  setWarRoomOpen: (warRoomOpen) => {
    set({ warRoomOpen });
    syncUrlParams({
      target: get().target,
      viewport: get().viewport,
      units: get().units,
      warRoomOpen,
    });
  },

  setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),

  setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),

  setSettingsOpen: (settingsOpen) => set({ settingsOpen }),

  setSelectedAlert: (selectedAlert) => set({ selectedAlert }),

  setHoveredHourIndex: (hoveredHourIndex) => set({ hoveredHourIndex }),

  setCustomEndpoints: (openMeteoBaseUrl, nwsProxyBaseUrl) =>
    set({ openMeteoBaseUrl, nwsProxyBaseUrl }),
}));
