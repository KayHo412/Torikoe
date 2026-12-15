# Torikoe — Frontend Proposal & Backend API Contract

This document is the complete UI proposal and backend API handoff for building the **Torikoe** React frontend (`src/`).  
The backend (`backend/`) is already implemented and runs at `http://127.0.0.1:3001` (proxied under `/api` by Vite at `http://127.0.0.1:5173`).

---

## 1. Product Concept & Honest Framing

Torikoe is a **staff decision-support dashboard** for **Tampere Joulutori 2026** built on top of Tampere's Reality Twin sensor exports:

- **Tab 1 — Today's Data (`Reality Twin CSV Replay · 15 Dec 2026`):** Replays real exported Tampere sensor CSVs (3 pedestrian walkways around Keskustori + `Sensorihubi 20` temperature and wind speed). Staff can step through 15-minute intervals, see real afternoon surges automatically flagged, and **Acknowledge** or **Resolve** alerts.
- **Tab 2 — What-If Sandbox (`Simulated Scenario`):** An interactive demo playground for the jury. Move sliders to increase pedestrian counts in a specific corridor, increase wind speed, drop temperature, or trigger a sensor dropout — and immediately see the steward warnings, winter weather operational advice, and a 15–30 minute trend projection.

### Guardrails to Keep Visible in the UI
- Never label Tab 1 as "LIVE" — always display `dashboard.sourceLabel` (`REALITY TWIN CSV REPLAY · 15 DEC 2026`).
- Always label Tab 2 clearly as `WHAT-IF SANDBOX · SIMULATED SCENARIO`.
- Keep the schematic map disclaimer visible: *"Illustrative schematic · not a navigational or safety map."*
- Keep the transparent rule note visible: *"Rule-based indicator and trend heuristic — not ML, crowd detection, or a safety assessment. Staff verify on site."*

---

## 2. Proposed UI Layout & Components

Keep the existing clean Nordic editorial design system in `src/styles.css` (warm paper `#f6f7f4`, forest green `#1d6a4b`, amber `#b86a18`, crisp white cards).

### Left Sidebar Navigation
Add two clear workspace tabs under **Workspace**:
1. **`Today's Data`** (icon: `◫`) — 15 Dec Reality Twin CSV replay
2. **`What-If Sandbox`** (icon: `◈`) — interactive jury simulator

*(Optional 3rd subtle footer/modal link: **`Data Sources`** powered by `GET /api/sensors`, showing the exact loaded Reality Twin CSV files, Sensor IDs, and detected overnight data gaps.)*

---

### Tab 1: `Today's Data` (Reality Twin Replay)

1. **Top Bar**
   - Breadcrumb: `Workspace / Today's Data`
   - Provenance pill: `{dashboard.sourceLabel}` (`REALITY TWIN CSV REPLAY · 15 DEC 2026`)
2. **Replay Control Strip** (powered by `GET /api/timeline` and `GET /api/dashboard?at=HH:MM`)
   - Left: `← Prev 15m` | **Current Time (`16:15 EET`)** | `Next 15m →` | `▶ Play / ⏸ Pause` (steps every ~2s)
   - Right: **Quick-Jump Surge Chips** (auto-populated from `timeline.surgeTimestamps`, e.g. `15:45`, `16:00`, `16:15`, `16:45`) so the presenter can jump straight to real surges in 1 click.
   - Optional range slider across `timeline.slots` with small amber tick marks on slots where `alertCount > 0`.
3. **4 Summary Metric Cards**
   - **Pedestrians · latest 15 min:** `dashboard.latestTotal` (sum across loaded walkways)
   - **Monitored corridors:** `dashboard.areas.length` (scales automatically when more CSVs are added!)
   - **Open alerts:** `dashboard.alerts.length` (rising corridors) + count of active advisories
   - **Downtown Weather (`Sensorihubi 20`):** `temperatureC` (`-5.9°C`), `windSpeedMs` (`0.7 m/s`), and `windChillC` (`Feels like -6°C`)
4. **Main 2-Column Grid**
   - **Left — Schematic Keskustori Map:**
     - Render each `area` dynamically using `area.mapSlot` (`north-walkway`, `south-walkway`, `east-street`, `west-corridor`, `center-plaza`, `north-bike`, `south-bike`).
     - Show `area.name`, `area.latestCount` (`people / 15 min`), `area.changePercent` (e.g., `+36%`), and a `RISING` amber/red badge if `area.rising === true` (or `OFFLINE` gray badge if `area.offline === true`).
     - **Important:** Design zone positioning so it handles **3, 4, 5, or 6+ corridors** cleanly as more CSVs are dropped into `backend/data/reality-twin/`.
   - **Right — Staff Attention Panel:**
     - Lists `dashboard.alerts` with severity badge (`medium` / `high`), `title`, `previousCount → latestCount (+X%)`, plain-language `recommendation` for the steward, and **Acknowledge** / **Resolve** buttons (`POST /api/alerts/:areaId/:action?at=HH:MM`).
     - Below alerts, list `dashboard.advisories` (cold comfort, wind, or sensor-health advisories) with distinct subtle styling.
5. **Bottom — 15-Minute Time-Series Chart**
   - Plots the 5-interval sliding window (`dashboard.timestamps`) for every corridor in `dashboard.areas`.
   - Use a 6–8 color palette so adding more CSV corridors later automatically gets distinct line colors.

---

### Tab 2: `What-If Sandbox` (Interactive Jury Demo)

1. **Top Bar & Preset Strip**
   - Provenance pill in distinct accent color: `WHAT-IF SANDBOX · SIMULATED SCENARIO`
   - **One-Click Jury Presets** (loaded from `GET /api/simulate/presets`):
     - `Normal Afternoon`
     - `Walkway Surge (+45%)`
     - `Arctic Wind (-15°C, 9 m/s)`
     - `Combined Peak Rush`
     - `Freeze-Thaw Slush (-1°C)`
     - `Sensor Dropout`
2. **2-Column Interactive Workspace**
   - **Left Panel — Scenario Controls:**
     - **Corridor Pedestrian Sliders:** For each corridor, a slider for `deltaPeople` (`-50` to `+150 people / 15 min`) or `multiplier` (`0.5×` to `2.5×`), plus a small `Offline` checkbox (`forceOffline`) to demonstrate false-alert suppression.
     - **Weather Sliders:**
       - Temperature (`-25°C` to `+5°C`, step `1°C`)
       - Wind Speed (`0` to `15 m/s`, step `0.5 m/s`)
       - Live readout of computed **Wind Chill (°C)** returned by the backend.
     - **Reset to Baseline** button.
     - Every slider change sends `POST /api/simulate` (debounced ~150 ms).
   - **Right Panel — Live System Response & Schematic Map:**
     - **Live Schematic Keskustori Map:** Reuse the same `<MarketMap />` component from Tab 1 so dragging any corridor slider up (or clicking a preset) immediately highlights that corridor as `RISING` or `OFFLINE` on the schematic map (keep the *"Illustrative schematic · not a navigational or safety map"* disclaimer visible).
     - **Baseline Diff Strip:** Shows `baselineComparison.baselineTotal → simulatedTotal` (`+delta`), `baselineAlertCount → simulatedAlertCount`, and `baselineWindChillC → simulatedWindChillC`.
     - **Triggered Alerts & Steward Instructions:** Immediately pops up exact warnings and plain-language instructions from `alerts` + `advisories` (e.g., steward dispatch, commuter bypass guidance, stroller/wheelchair clearance, freeze-thaw gritting check, cold-weather steward rotation, signage check, or sensor-offline manual check).
     - **15-Min & 30-Min Trend Projection:** Displays each corridor's `area.projection.in15Min` and `area.projection.in30Min` (can be drawn as a dashed extension on the chart) with a clear note: *"Transparent damped-linear trend heuristic, not ML."*

---

## 3. Backend API Contract

All endpoints are served under `/api` (Vite proxies `/api` → `http://127.0.0.1:3001`).

### 3.1 `GET /api/dashboard`
Query params (all optional):
- `at`: Tampere local time bucket, e.g. `16:15` (defaults to `16:15`)
- `index`: zero-based slot index from `/api/timeline`
- `source`: pass `simulated` to force the legacy synthetic fallback

```ts
interface DashboardResponse {
  sourceLabel: string;
  isSimulated: boolean;
  rule: string;
  rulePercent: number;
  timestamps: string[]; // 5 labels, e.g. ["15:15", "15:30", "15:45", "16:00", "16:15"]
  areas: EvaluatedArea[];
  latestTotal: number;
  alerts: OperationalAlert[];
  advisories: OperationalAdvisory[];
  weather: WeatherSnapshot | null;
  replay: {
    currentTimestamp: string;
    currentIndex: number;
    totalSlots: number;
    hasPrevious: boolean;
    hasNext: boolean;
    availableTimestamps: string[];
  };
  generatedAt: string;
}

interface EvaluatedArea {
  id: string;
  name: string;
  sensorId?: string;
  direction?: string;
  mapSlot:
    | 'north-walkway'
    | 'south-walkway'
    | 'east-street'
    | 'west-corridor'
    | 'south-bike'
    | 'north-bike'
    | 'center-plaza'
    | 'ambient';
  readings: number[];
  latestCount: number;
  previousCount: number;
  changePercent: number;
  rising: boolean;
  offline: boolean;
  sampleCount: number; // out of 15 one-minute samples
  projection: {
    in15Min: number;
    in30Min: number;
    projectedChangePercent: number;
    willTriggerNextInterval: boolean;
    method: 'damped-linear-heuristic';
  };
}

interface OperationalAlert {
  id: string;
  areaId: string;
  areaName: string;
  severity: 'info' | 'medium' | 'high';
  title: string;
  recommendation: string;
  latestCount: number;
  previousCount: number;
  changePercent: number;
  timestamp: string;
  acknowledged: boolean;
  resolved: boolean;
}

interface OperationalAdvisory {
  id: string;
  category:
    | 'weather-cold'
    | 'weather-wind'
    | 'weather-freeze-thaw'
    | 'combined-weather-surge'
    | 'sensor-health';
  severity: 'info' | 'medium' | 'high';
  title: string;
  reason: string;
  recommendation: string;
  areaId?: string;
}

interface WeatherSnapshot {
  timestamp: string;
  stationName: string;
  temperatureC: number | null;
  windSpeedMs: number | null;
  windChillC: number | null;
  tempSensorId?: string;
  windSensorId?: string;
  source: 'reality-twin-csv' | 'sandbox-override' | 'unavailable';
}
```

### 3.2 `GET /api/timeline`
Returns all available 15-minute replay slots from the loaded CSVs, plus `surgeTimestamps` for quick-jump buttons.

```ts
interface TimelineResponse {
  sourceLabel: string;
  defaultTimestamp: string;
  surgeTimestamps: string[];
  slots: Array<{
    index: number;
    timestamp: string;
    bucketIso: string;
    totalPeoplePer15Min: number;
    risingAreaIds: string[];
    alertCount: number;
    temperatureC: number | null;
    windSpeedMs: number | null;
  }>;
}
```

### 3.3 `POST /api/alerts/:areaId/:action`
- `:action` is `acknowledge`, `resolve`, or `reset`.
- Pass `?at=16:15` (matching `dashboard.replay.currentTimestamp`) so actions apply to the active replay slot.

### 3.4 `GET /api/simulate/presets`
Returns `{ presets: SandboxPreset[] }` for rendering one-click preset buttons in the Sandbox tab.

### 3.5 `POST /api/simulate`
Request body (`Content-Type: application/json`):
```json
{
  "baseTimestamp": "15:30",
  "presetId": "walkway-surge",
  "areaOverrides": {
    "keskustori-d-south-eastbound": { "deltaPeople": 55, "forceOffline": false }
  },
  "weatherOverrides": {
    "temperatureC": -15,
    "windSpeedMs": 8.5
  }
}
```
Response: Same shape as `/api/dashboard` (minus `replay`), plus `presetApplied`, `baseTimestamp`, and `baselineComparison`:
```ts
baselineComparison: {
  baselineTotal: number;
  simulatedTotal: number;
  deltaTotal: number;
  baselineAlertCount: number;
  simulatedAlertCount: number;
  baselineWindChillC: number | null;
  simulatedWindChillC: number | null;
}
```

### 3.6 `GET /api/sensors` & `POST /api/sensors/reload`
- `GET /api/sensors` returns all loaded Reality Twin CSV files, their Sensor IDs, row counts, and detected data gaps.
- `POST /api/sensors/reload` re-scans `backend/data/reality-twin/*.csv` without restarting the server — useful if new CSVs are dropped in during the hackathon.

---

## 4. Adding More CSV Files Later

Whenever new Reality Twin CSVs are exported from other locations, simply drop them into `backend/data/reality-twin/`.  
All known Tampere sensor IDs (Keskustori D walkways, bike lanes, roadway, buses, Tuomiokirkonkatu 30, and all 9 `Sensorihubi` hubs) are pre-registered in `backend/data-sources/sensor-registry.ts`, and any new unregistered IDs load automatically with a safe fallback name.

---

## 5. Future Development Roadmap (Tampere Keskustori–Specific)

Next-phase upgrades beyond the current MVP (note: freeze-thaw surface checks, commuter/stroller steward guidance, and the live schematic map in Tab 2 are already included in the current API & proposal):

1. **Multimodal Transit & Bike-Lane Spillover Signals:** Ingest Keskustori D `bus_count`, `tram_count`, and bike-lane `pedestrian_count` streams to anticipate incoming transit waves and flag pedestrian spillover near cycling/*Ratikka* corridors.
2. **Multi-Hub Wind-Tunnel Clustering:** Combine wind direction and gusts across multiple downtown `Sensorihubi` stations (8, 14, 15, 16, 18, 20, 24, 25, 32) to anticipate when cold drafts from Tammerkoski/Hämeenkatu push visitors into sheltered food and *glögi* zones.
3. **Authorized Live Reality Twin API & Multi-Week Forecasting:** Replace the CSV replay adapter with an authorized live Tampere IoT API adapter behind `PedestrianDataSource`, and upgrade the simple damped-linear trend heuristic only after multi-week historical data is available.

