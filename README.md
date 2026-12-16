# Torikoe

Operational decision-support dashboard for the **Tampere Joulutori Innovation Challenge 2026**.

Torikoe pairs real **Tampere Reality Twin** pedestrian and microclimate telemetry with an interactive Keskustori layout so market staff can spot entrance surges, track freeze-thaw and wind-chill comfort conditions, coordinate stewards, preview bilingual visitor signage, and test "what-if" scenarios—including service-robot rerouting—before conditions escalate.

> **Pedestrian & weather telemetry → entrance alert on Keskustori map → steward action, persistent shift log & bilingual visitor guidance**

---

## Key Capabilities

### 1. Today's Data — Multi-Day Reality Twin Replay
- **Multi-day browsing (`15 Dec` | `16 Dec`):** Automatically merges and deduplicates per-minute Reality Twin CSV exports across days (`backend/data/reality-twin/`) and lands on each day's strongest market-hours surge.
- **15-minute replay timeline:** Play/pause, step backward/forward, scrub the full day, or jump directly to detected surge markers.
- **Keskustori schematic map:** Modeled on the official 2026 Joulutori layout (vendor stalls `1–56`, Munkkikahvila `57`, Glögiravintola `58`, Aito Sauna `59`, Karuselli `61`, Tampereen Teatteri, and Hämeenkatu). Hover any entrance corridor to preview live metrics or click its circle to pin situational badges (`Wheelchair friendly` / `Mobility caution`, `Slippery`, `Severe cold` / `Freezing`, `Windy`, `Crowded`, signal health).
- **Persistent SQLite incident log:** Powered by Node.js built-in `node:sqlite` (`backend/data/torikoe-incidents.sqlite`). Alerts carry `DD MMM HH:MM EET` timestamps and remain open until staff explicitly resolve them with 1-click outcome tags (`Redirected crowd`, `Cleared stall queue`, `Gritted ice/slush`, `Checked — normal`). Past resolutions can be reopened or exported as `torikoe-shift-report.csv`.
- **Bilingual visitor advisor & digital sign preview (FI / EN):** Identifies the calmest accessible entrance, drafts Finnish and English guidance notices, and opens a high-contrast municipal Keskustori entrance sign preview.
- **Full-day activity trend:** Expandable Recharts timeline comparing entrance counts across the selected day.

### 2. What-If Sandbox & Robot Routing Preview
- **Pure scenario simulation:** Independent of historical replay data—adjust per-entrance crowd levels, force sensor outages, or tune temperature and wind speed, or apply one-click presets.
- **Short-term momentum (`+15m / +30m`):** Transparent damped linear heuristic (explicitly non-ML) showing projected near-term flow.
- **Interactive service-robot routing (`Puhdas-01`):** Click a destination anywhere inside Keskustori to compute a live path that automatically reroutes around congested entrances.
- **Control contract feed (`torikoe/robot/v1`):** Displays the structured JSON payload designed for downstream MQTT or webhook integration.

---

## Getting Started

### Prerequisites
- **Node.js 24+** (uses built-in `node:sqlite`)
- **npm 10+**

### Install & Run Locally

```bash
npm install
npm run dev
```

This starts both servers concurrently:
- **Frontend (Vite + React 19):** `http://127.0.0.1:5173` (proxies `/api/*` to the backend)
- **Backend (Express + TypeScript):** `http://127.0.0.1:3001`

### Individual Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Run backend and frontend together with hot reload |
| `npm run dev:backend` | Run Express API in watch mode (`tsx watch`) |
| `npm run dev:frontend` | Run Vite dev server only |
| `npm run start:backend` | Run Express API once without watch mode |
| `npm run build` | Type-check frontend + backend (`tsc`) and build production bundle |
| `npm run format` | Format codebase with `oxfmt` |

---

## Reality Twin Data & Sensors

Torikoe reads Tampere Reality Twin CSV exports from `backend/data/reality-twin/`. Multiple files for the same sensor are merged and deduplicated by minute automatically, and any full day with sufficient shared slots appears in the Replay date switcher.

### Registered Sensors (`backend/data-sources/sensor-registry.ts`)

| Location / Metric | Sensor ID | Status |
| --- | --- | --- |
| **Northwest Entrance** (Kauppakatu) | `rnYHA9o1AJL-7YE6UkAK0MmY_hXPv6pv` | Active (`15 Dec` & `16 Dec`) |
| **Southeast Entrance** (Hämeenkatu) | `Mw9V6GMqu-RXcz92Z64OT3n33bxCbq6F` | Active (`15 Dec` & `16 Dec`) |
| **Northeast Entrance** (Vanha kirkko) | `IiAlaz8wJ7Dx7wH0OerewodmncSZc0dn` | Registered (awaiting stable signal) |
| **Southwest Entrance** (Raatihuone) | `UkB66krGOXiDKFNiM-JSpeLnechBphm2` | Registered (awaiting stable signal) |
| **Sensorihubi 20 · Temperature** | `RASwrkIjWpAZmRU5_wsxuIlsXa7QrhIg` | Active (`15 Dec` & `16 Dec`) |
| **Sensorihubi 20 · Wind Speed** | `9gDy2uz7Iz_sx7hSTfdDXhtkOgZG71Yy` | Active (`15 Dec` & `16 Dec`) |

To add new Reality Twin exports, drop the CSV files into `backend/data/reality-twin/` and click **Reload CSVs** inside the **Data Sources** dialog (or `POST /api/sensors/reload`).

---

## Architecture

```text
Torikoe/
├── backend/
│   ├── index.ts                     # Express REST API (port 3001)
│   ├── db.ts                        # Persistent SQLite IncidentStore (node:sqlite)
│   ├── rules.ts                     # Surge detection, weather/freeze-thaw advisories, FI/EN guidance
│   ├── sandbox.ts                   # Pure What-If simulation engine & presets
│   ├── data-sources/
│   │   ├── reality-twin-csv.ts      # Multi-day CSV loader, minute deduplication, wind chill
│   │   ├── sensor-registry.ts       # Keskustori entrance & Sensorihubi 20 sensor metadata
│   │   ├── simulator.ts             # Fallback deterministic simulator
│   │   └── types.ts                 # Shared domain & DataSource interfaces
│   └── data/reality-twin/           # Tampere Reality Twin CSV exports (15 Dec & 16 Dec 2026)
└── src/
    ├── App.tsx                      # Top navigation shell (Today's Data / What-If Sandbox)
    ├── api/                         # Typed HTTP client, response types, offline demo fallback
    ├── components/
    │   ├── map/                     # Keskustori SVG map, layout geometry, entrance condition badges
    │   └── ui/                      # Bilingual visitor advisor, digital sign preview, Data Sources modal
    ├── features/
    │   ├── today/                   # ReplayStrip (date switcher), KPI row, AlertsPanel, ActivityChart
    │   └── sandbox/                 # ScenarioControls, Puhdas-01 pathfinding graph, torikoe/robot/v1 feed
    └── hooks/                       # useTodayData, useSandbox
```

### API Endpoints

| Method & Path | Purpose |
| --- | --- |
| `GET /api/health` | Service health, active data mode (`csv` / `simulated`), file and slot counts |
| `GET /api/timeline?date=YYYY-MM-DD` | 15-minute slots, surge timestamps, and available dates for the Replay bar |
| `GET /api/series?date=YYYY-MM-DD` | Full-day entrance time series for the activity chart |
| `GET /api/dashboard?index=N&date=YYYY-MM-DD` | Evaluated snapshot (areas, weather, advisories, FI/EN guidance, persisted alerts) |
| `GET /api/incidents` | Full persistent SQLite incident log |
| `GET /api/incidents/export.csv` | Download shift incident report as CSV |
| `DELETE /api/incidents?at=...&date=...` | Clear persisted incident log |
| `POST /api/alerts/:id/:action` | `acknowledge`, `resolve` (with optional outcome `note`), or `reset` an incident |
| `GET /api/simulate/presets` | List built-in What-If scenario presets |
| `POST /api/simulate` | Run pure What-If crowd & weather simulation |
| `GET /api/sensors` | Loaded CSV files, sensor summaries, and detected data gaps |
| `POST /api/sensors/reload` | Hot-reload CSVs from `backend/data/reality-twin/` |

---

## Transparent Rules & Safety Boundaries

- **Rising-activity rule:** Flags an entrance when its latest 15-minute count rises by **≥ 20%** over the preceding 15-minute interval (with a baseline of at least **15 people**) and sensor signal is healthy (**≥ 5/15** one-minute samples).
- **Weather & surface advisories:**
  - **Freeze-thaw surface check:** Triggered between `-3°C` and `+2°C` when foot traffic compacts snow into slick ice/slush.
  - **Wind chill & strong wind:** Flags cold exposure (`≤ -10°C` feels-like) and high-wind gusts (`≥ 6 m/s`).
- **Sensor health protection:** Entrances with `< 5/15` samples are marked offline and suppressed from automated surge alerts to prevent false positives.
- **Decision-support only:** Torikoe is an operational aid—market staff always make the final decision. The Keskustori layout is schematic and is **not** an emergency evacuation plan. The `+15m / +30m` sandbox projection is a damped linear heuristic, not a trained machine-learning forecast.
