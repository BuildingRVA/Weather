# Fieldcast

A personal environmental dashboard for iPhone, centered on Maidens, Virginia (37.6700° N, 77.8700° W). The app runs as a static site. The browser needs no build step, API credentials, account, or paid weather service. The included JSON files are actual provider responses or reductions of those responses, with retrieval timestamps.

## Deploy to GitHub Pages

1. Create a public GitHub repository named `fieldcast` with `main` as the default branch.
2. Extract the ZIP. Copy the contents of the extracted project into the repository root. Confirm that `index.html`, `data/weather.json`, and `.github/workflows/pages.yml` are present at those paths on GitHub. GitHub Desktop is convenient for this step because the workflow directory can be hidden in a file picker. Commit and push to `main`.
3. In the repository, open **Settings → Pages → Build and deployment → Source** and select **GitHub Actions**. Enable repository Actions if prompted.
4. Open **Actions → Fieldcast Pages → Run workflow** and choose `main`. A first run triggered by your initial push can precede the Pages setting. Run the workflow again after setting the source if necessary.
5. When the **Publish** step succeeds, open the deployment URL shown in the workflow or in **Settings → Pages**. For a project repository it usually looks like `https://YOUR-USERNAME.github.io/fieldcast/`.
6. Open that URL in **Safari on the iPhone**, tap **Share → Add to Home Screen**, enable **Open as Web App** if shown, then tap **Add**. Launch the new icon while online once so it can save its own app shell and readings.

Pushes to `main` redeploy code changes. The included workflow also schedules a refresh at minute 17 of each UTC hour. GitHub can queue or disable scheduled runs. The Actions tab shows the last actual run and any provider-specific warnings. The workflow uses read-only repository contents access and Pages deployment permissions. It writes snapshots into the deployment artifact and cache. Your git history stays free of hourly weather commits.

[GitHub Pages workflow documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) · [Apple Home Screen instructions](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios)

## Using the app

| Screen | What to do |
| --- | --- |
| **Today** | Drag across any chart. The cursor and timestamp move together across the stacked plots. Weather covers temperature, hourly precipitation, humidity and cloud cover. Wind adds speed, gusts and compass direction **from** which the wind blows. Field adds surface soil temperature, top-centimeter moisture, sunrise, sunset and approximate lunar illumination. Near Maidens it also shows provisional James River flow at Cartersville. |
| **Forecast** | Scrub Outlook for the daily condition, precipitation probability, high, low, total precipitation and snowfall depth. Models compares GFS, ECMWF and ICON daily highs. Spread shows the GEFS median and central 80% member range at six-hour intervals. NWS opens the official forecaster-written periods. Tap a period to expand it. |
| **Radar** | Pinch to zoom or drag to pan. Press play, select a speed, or move the timeline manually. Twelve requested frames span 55 minutes at five-minute intervals. The newest request runs five to ten minutes behind the clock to allow for mosaic assembly. Current alerts toggles regional NWS warning layers and available point-alert polygons. These warnings describe current conditions throughout playback. Tap the header alert icon for NWS text at the selected location. |
| **History** | Switch between 7, 30 and 90 days. Scrub daily mean temperature or cumulative liquid rainfall against a same-season five-year average. Totals and differences appear above the charts. |

Tap the location pill for GPS, city search, saved places or manual coordinates. After choosing a new place, reopen the location menu and tap **Save** to favorite it. The app remembers your selected location, favorites, chart layers, radar speed and warning-overlay preference on that device. Location queries send coordinates to the data providers. Only the public Maidens coordinates are included in the Pages job.

Tap the footer for source links and per-feed retrieval times. Chart timestamps use the location's time. Retrieval timestamps, radar frames, NWS issue times, and USGS measurement timestamps display in the device's time zone. Zero is a measured or modeled value. A dash or interrupted line indicates missing data.

## Data sources and limits

| Feed | Implementation and interpretation |
| --- | --- |
| [Open-Meteo Forecast](https://open-meteo.com/en/docs) | Best-match model data for current conditions and up to 16 local calendar days. Temperatures are °F, wind is mph and water depths are inches. Soil moisture is volumetric percent. Current conditions and soil variables are model estimates. Daylight event times come from the provider's astronomical calculations. |
| [Open-Meteo individual models](https://open-meteo.com/en/docs) | Independent requests for GFS Seamless, ECMWF IFS 0.25° and ICON Seamless. The app requests 15, 15 and 7 days respectively. The graph aligns dates across models, so an unavailable model or shorter horizon leaves a gap. |
| [Open-Meteo Ensemble](https://open-meteo.com/en/docs/ensemble-api) | Ten days of GFS 0.25° ensemble air temperature. Includes the control and available perturbed members. At each sampled time the app sorts finite member values and linearly interpolates P10, median and P90. At least five members must be available. The band measures ensemble disagreement and has no guarantee of 80% observed coverage. |
| [NWS API](https://www.weather.gov/documentation/services-web-api) | Resolves the official forecast through the location's points endpoint. Active alerts use a separate point query and expiry check. An alert can have text with no polygon. U.S. forecasts and alerts depend on NWS coverage. The browser sends its normal user agent. The snapshot job identifies the repository in its user agent. |
| [Iowa Environmental Mesonet](https://mesonet.agron.iastate.edu/ogc/) | Timestamped CONUS NEXRAD reflectivity through WMS-T. The separate current warnings WMS supplies polygon and county-based regional overlays while panning. The selected-point count comes from the NWS API. Clear-air frames can be transparent. Tile request failures surface on the map. Radar requires a network connection. |
| [OpenStreetMap](https://operations.osmfoundation.org/policies/tiles/) | Standard attributed basemap. Loads the visible viewport using normal browser HTTP caching. No bulk or offline tile downloads. |
| [Historical Weather](https://open-meteo.com/en/docs/historical-weather-api) | Uses ERA5-Land gridded reanalysis. The latest period ends six UTC calendar days before today to allow for publication latency. The comparison uses equal-length windows ending on the corresponding date in each of the previous five years. February 29 aligns to February 28 in a non-leap year. All five years must contribute to a displayed average. A missing rainfall day makes the remainder of that cumulative series unknown. This is a recent five-year reference rather than an official 30-year climate normal. |
| [USGS Water Data](https://api.waterdata.usgs.gov/) | Queries the latest continuous streamflow series (00060) at [James River at Cartersville, USGS-02035000](https://waterdata.usgs.gov/monitoring-location/USGS-02035000/). The app shows the reported measurement time and approval status. This fixed regional gauge appears within approximately half a degree latitude and 0.7° longitude of Maidens. |
| Lunar calculation | Approximate current illuminated fraction using a 29.53058885-day mean synodic month and a January 6, 2000 new-moon reference. It runs locally without a request. |

Open-Meteo's free open-access service is intended for noncommercial use. Its published allowances include 600 calls per minute, 5,000 per hour, and 10,000 per day. Multi-variable and long-range requests can count as multiple calls. Provider availability and product horizons can change. [Open-Meteo terms and limits](https://open-meteo.com/en/pricing)

## Refresh, fallback and offline behavior

- While visible, the app checks the active screen's feeds every five minutes and on return to the foreground. Alerts expire from the request cache after five minutes, current weather and river after 15 minutes, model and official forecasts after an hour, and archive requests after a day. The refresh button bypasses these freshness windows. iOS can suspend a background app. This dashboard does not deliver push warnings.
- Each feed loads independently. For Maidens a packaged snapshot can render immediately while the direct request runs. On direct failure, the app uses the newer available Pages snapshot or device copy. A snapshot keeps its original retrieval timestamp even after repeated failures.
- For other locations, direct requests fall back to locally saved data for the same coordinates. If a first request fails and the location has no saved reading, the app displays an unavailable state.
- The service worker caches local application assets. Successful API responses are saved by feed and rounded coordinates. Open each desired screen while online to populate that location's cache. Map tiles and unvisited feeds need connectivity. Safari storage eviction, private browsing and clearing website data can remove saved readings.
- Stale or expired alerts cannot establish that a location is clear. The point-alert view reports an unavailable status after 15 minutes or when the browser reports it is offline. Regional WMS imagery depends on its own connection. Official NWS text is linked from the alert panel.

## Local development and verification

From the extracted project root, start a local static server:

```sh
python3 -m http.server 8000
```

Open `http://localhost:8000/`. ES modules and service workers require a web origin. GPS and installation use HTTPS on the deployed phone site. A plain HTTP LAN address can show the dashboard but may lack secure-context capabilities. [Browser geolocation requirements](https://developer.mozilla.org/en-US/docs/Web/API/Geolocation_API)

Run the dependency-free data and chart tests with Node.js 22 or newer:

```sh
node --test tests/*.test.mjs
```

Refresh the local Maidens data using Node and curl:

```sh
node scripts/snapshot.mjs
```

An optional Playwright smoke test runs a local server, interrupts upstream feeds, navigates each screen at three phone sizes, checks synchronized cursors, switches favorites, verifies location isolation, then stops the local server and reopens the cached app.

```sh
python3 -m pip install playwright
python3 -m playwright install chromium webkit
python3 tests/mobile.py
BROWSER=webkit python3 tests/mobile.py
```

On Linux, Playwright may also need its browser system dependencies. On Windows PowerShell, set `$env:BROWSER = "webkit"` before the last test. Set `BROWSER_EXECUTABLE` to test an existing compatible browser binary.

## Architecture

| Path | Responsibility |
| --- | --- |
| `index.html`, `manifest.webmanifest`, `icons/` | Entry point and Home Screen identity. URLs are relative for GitHub project repositories. |
| `app/sources.mjs` | Shared provider queries, model identifiers, date windows, ensemble reduction and default location. |
| `app/store.mjs` | Per-location storage, freshness, request deduplication and fallback selection. |
| `app/main.mjs` | Screen lifecycle, foreground refresh, location selection, source details and alert dialogs. Discards late results after a location or layer switch. |
| `app/screens.mjs`, `app/charts.mjs`, `app/ui.mjs` | Screen models, interactive chart renderer, missing-value treatment, dates, units and accessible controls. |
| `app/radar.mjs`, `vendor/` | Map lifecycle, frame playback, overlays and locally bundled Leaflet. |
| `app/style.css`, `app/terrain.svg` | Responsive phone layout, safe areas, reduced-motion support and decorative topography. |
| `sw.js` | Scope-specific offline application cache. The workflow uses the git commit to version deployed shell assets. |
| `scripts/snapshot.mjs`, `data/`, `.github/workflows/pages.yml` | Public home-location fallback, atomic per-feed writes, scheduled refresh and Pages deployment. |
| `tests/` | Data regressions and optional mobile browser smoke tests. |

To add a provider, define its request and normalization in `sources.mjs`, choose a freshness window in `store.mjs`, then request it from the applicable screen and render its missing-data state. Include it in `feedKeys` if it should have a Maidens snapshot. Add new app-shell assets to `sw.js`.

## Release checks

The packaged version passed six Node regression tests and the mobile smoke test in both WebKit and Chromium. Primary views were checked at 390×844, 375×667 and 320×568 CSS pixels. The two larger portrait viewports fit without page scrolling. The shortest viewport permits vertical scrolling while keeping navigation available. Long official forecast text scrolls inside its panel.

A separate online Chromium run fetched live data from the best-match forecast, all three deterministic models, ensemble, archive, NWS points/forecast, NWS alerts and USGS endpoints. It also loaded live radar and basemap imagery, advanced the radar loop, searched for Richmond, selected a geolocation provided by the test browser and saved it as a favorite. The IEM regional warnings endpoint returned a valid PNG. Browser tests exercised both a direct-feed outage and reopening the cached app after its local server was stopped. Physical iPhone installation, hardware GPS acquisition and publication into your GitHub account remain deployment checks.
