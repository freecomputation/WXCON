# WXCON — Atmospheric Operations Terminal

**WXCON** (*Weather Condition*) is a free, open-source (`GNU AGPL-3.0`), zero-backend meteorological workstation designed for weather hobbyists, storm trackers, and numerical weather prediction (NWP) enthusiasts.

## Features (v1)
- **Tactical GIS Viewport (MapLibre GL JS):** Dark-room OpenFreeMap vector coastlines, adaptive lat/lon graticule grid, and click-anywhere target lock synchronized to shareable URL query parameters (`?lat=&lon=&z=&units=&warroom=`).
- **Live NEXRAD Radar Mosaic Loop:** Flicker-free 11-frame 50-minute CONUS radar animation via CORS-enabled Iowa Environmental Mesonet (IEM) tiles.
- **NWS Severe Polygon Intelligence:** Live `api.weather.gov` active CAP polygons with click-to-inspect monospaced dispatches and ray-cast target intersection checks.
- **WXCON-1 to WXCON-5 Threat Engine:** Deterministic atmospheric condition tiering based on active NWS alerts, CAPE/CIN + 500 hPa flow, and ensemble spread.
- **Multi-Model War Room:** Synchronized `HRRR CONUS`, `ECMWF IFS`, `GFS Global`, and `ICON` curves overlaid onto client-computed ensemble percentile bands (`P10–P90` / `P25–P75`), plus CAPE/500 hPa jet overlap, precip/gust comparison, and a 48h consensus delta table.
- **Optional NWP Wind Vectors:** Viewport-sampled surface wind vector layer powered by Open-Meteo multi-coordinate batching.
- **Command Palette (`Cmd+K` / `/`):** Jump to cities, preset tactical sectors, or raw `lat, lon` coordinates.

## Development

```bash
npm install
npm test
npm run dev
```

## Build

```bash
npm run build
```

## License & Data Attribution
- **Codebase:** GNU Affero General Public License v3.0 (`AGPL-3.0`) — see [LICENSE](./LICENSE).
- **Forecast & Ensemble NWP Data:** [Open-Meteo](https://open-meteo.com/) (`CC BY 4.0`, free for non-commercial use; self-hostable endpoint override supported in Settings).
- **Radar & Severe Warnings:** Iowa Environmental Mesonet (IEM) & NOAA National Weather Service (`api.weather.gov`).
- **Basemap:** [OpenFreeMap](https://openfreemap.org/) (`MIT`) & OpenStreetMap contributors.
