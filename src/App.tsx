import { useMemo } from 'react';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { fetchNwsActiveAlerts } from './api/nws';
import {
  fetchEnsembleForecast,
  fetchMultiModelForecast,
  fetchRegionalNwpGrid,
} from './api/openMeteo';
import { AlertDispatchModal } from './components/hud/AlertDispatchModal';
import { CommandPalette } from './components/hud/CommandPalette';
import { LayerSidebar } from './components/hud/LayerSidebar';
import { SettingsModal } from './components/hud/SettingsModal';
import { TimelineBar } from './components/hud/TimelineBar';
import { TopOpsBar } from './components/hud/TopOpsBar';
import { TacticalMap } from './components/map/TacticalMap';
import { WarRoomDrawer } from './components/warroom/WarRoomDrawer';
import { evaluateWxconLevel } from './engine/wxconLevel';
import { useWxconStore } from './store/useWxconStore';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function WxconWorkspace() {
  const target = useWxconStore((s) => s.target);
  const mapBounds = useWxconStore((s) => s.mapBounds);
  const layers = useWxconStore((s) => s.layers);
  const ensembleModel = useWxconStore((s) => s.ensembleModel);
  const openMeteoBaseUrl = useWxconStore((s) => s.openMeteoBaseUrl);
  const nwsProxyBaseUrl = useWxconStore((s) => s.nwsProxyBaseUrl);

  const latKey = target.lat.toFixed(3);
  const lonKey = target.lon.toFixed(3);

  const alertsQuery = useQuery({
    queryKey: ['nws-alerts', nwsProxyBaseUrl],
    queryFn: ({ signal }) => fetchNwsActiveAlerts(nwsProxyBaseUrl, signal),
    staleTime: 60_000,
    refetchInterval: 90_000,
  });

  const forecastQuery = useQuery({
    queryKey: ['om-forecast', latKey, lonKey, openMeteoBaseUrl],
    queryFn: ({ signal }) =>
      fetchMultiModelForecast({
        lat: target.lat,
        lon: target.lon,
        forecastDays: 7,
        openMeteoBaseUrl,
        signal,
      }),
    staleTime: 15 * 60_000,
  });

  const ensembleQuery = useQuery({
    queryKey: ['om-ensemble', latKey, lonKey, ensembleModel, openMeteoBaseUrl],
    queryFn: ({ signal }) =>
      fetchEnsembleForecast({
        lat: target.lat,
        lon: target.lon,
        modelId: ensembleModel,
        forecastDays: 7,
        ensembleBaseUrl: openMeteoBaseUrl,
        signal,
      }),
    staleTime: 30 * 60_000,
  });

  const boundsKey = mapBounds
    ? mapBounds.map((b) => b.toFixed(1)).join(',')
    : 'none';

  const nwpGridQuery = useQuery({
    queryKey: ['om-wind-grid', boundsKey, openMeteoBaseUrl],
    enabled: layers.nwpWindGrid && mapBounds !== null,
    queryFn: ({ signal }) => {
      const [west, south, east, north] = mapBounds!;
      return fetchRegionalNwpGrid({
        west,
        south,
        east,
        north,
        openMeteoBaseUrl,
        signal,
      });
    },
    staleTime: 10 * 60_000,
  });

  const evaluation = useMemo(
    () =>
      evaluateWxconLevel({
        lat: target.lat,
        lon: target.lon,
        alerts: alertsQuery.data?.features ?? [],
        forecast: forecastQuery.data,
        ensemble: ensembleQuery.data,
      }),
    [target.lat, target.lon, alertsQuery.data, forecastQuery.data, ensembleQuery.data],
  );

  const hrrrAvailable = Boolean(forecastQuery.data?.models.ncep_hrrr_conus.available);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#06090D] text-slate-200">
      <TopOpsBar
        evaluation={evaluation}
        elevationM={forecastQuery.data?.elevationM}
        hrrrAvailable={hrrrAvailable}
      />

      <main className="relative flex min-h-0 flex-1 overflow-hidden">
        <LayerSidebar
          evaluation={evaluation}
          alertsData={alertsQuery.data}
          alertsLoading={alertsQuery.isLoading}
          alertsError={alertsQuery.isError}
          divergenceIndex={ensembleQuery.data?.divergenceIndex}
          nwpGridCount={nwpGridQuery.data?.length ?? 0}
          nwpGridLoading={nwpGridQuery.isFetching}
        />

        <section className="relative min-w-0 flex-1">
          <TacticalMap
            alertsData={alertsQuery.data}
            nwpGridPoints={nwpGridQuery.data}
            threatColor={evaluation.color}
          />
        </section>

        <WarRoomDrawer
          forecast={forecastQuery.data}
          forecastLoading={forecastQuery.isLoading}
          forecastError={forecastQuery.isError}
          ensemble={ensembleQuery.data}
          ensembleLoading={ensembleQuery.isLoading}
        />
      </main>

      <TimelineBar />

      <AlertDispatchModal />
      <CommandPalette />
      <SettingsModal />
    </div>
  );
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <WxconWorkspace />
    </QueryClientProvider>
  );
}

export default App;
