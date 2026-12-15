# Torikoe

Torikoe is a staff dashboard prototype for the Tampere Joulutori Innovation Challenge. It demonstrates:

**Simulated pedestrian readings → area alert on the map → staff acknowledge or resolve**

All readings and alerts are explicitly simulated. The market map is schematic and is not a navigation or safety map. Torikoe does not detect real crowds or validate conditions on site.

## Stack and roles

- **Frontend:** React + TypeScript, served and built with Vite.
- **API backend:** Node.js + TypeScript + Express. It serves dashboard readings and handles alert actions.
- **Data source:** A replaceable TypeScript interface and deterministic simulator, separate from the rising-activity rule.

Node.js has two distinct roles here: Vite uses it for frontend development/build tooling, and Express uses it to run the API backend.

## Run locally

Install dependencies once:

```sh
npm install
```

Run the API backend and frontend together:

```sh
npm run dev
```

Open the local URL printed by Vite (normally http://127.0.0.1:5173). Vite proxies `/api` requests to the Node.js API on `127.0.0.1:3001`.

You can also run them separately in different terminals:

```sh
npm run dev:backend
npm run dev:frontend
```

For the frontend production build, run `npm run build`. To run only the API backend without watch mode, run `npm run start:backend`.

## Simulated readings and alert rule

`backend/data-sources/simulator.ts` provides fabricated counts for three named areas at five 15-minute timestamps. Values mean people per 15-minute sample; the dashboard labels them as simulated.

`backend/rising-rule.ts` flags an area when its latest sample is at least 20% above the preceding sample. This describes a change in sample values only; it is not crowd detection or a safety assessment. Alert acknowledgement and resolution are held in memory and reset when the backend restarts.

## Connecting a real source later

Add a CSV or API adapter under `backend/data-sources/` that implements `PedestrianDataSource` from `backend/data-sources/types.ts`. Return readings with an area id/name, timestamp, and people-per-15-minute value, and provide an accurate source label. Select the adapter when constructing the API in `backend/index.ts`; the dashboard response and alert rule can continue to consume the same reading shape.

## Future development

Planned Keskustori-specific enhancements (see also [FRONTEND_PROPOSAL.md](FRONTEND_PROPOSAL.md)):

- **Freeze-thaw surface checks (`-3°C` to `+2°C`):** Prompt gritting/sanding checks when near-freezing temperatures coincide with heavy walkway traffic.
- **Commuter vs. market perimeter guidance:** Help staff keep Hämeenkatu transit-commuter bypasses clear when market-side stall queues grow.
- **Accessibility & stroller checks:** Add explicit stroller/wheelchair clearance checks to peak-hour steward prompts.
- **Multimodal transit & bike-lane spillover:** Ingest Keskustori D `bus_count`, `tram_count`, and bike-lane `pedestrian_count` feeds to anticipate transit waves and spot walkway spillover.
- **Open-square wind-tunnel clustering:** Use wind direction and gusts from downtown `Sensorihubi` stations to anticipate clustering around sheltered food and *glögi* zones.
- **Live schematic map in What-If Sandbox:** Show real-time corridor highlights on the schematic map as sandbox sliders are adjusted.
- **Authorized live API & multi-week forecasting:** Swap the CSV replay adapter for an authorized live Reality Twin data feed and upgrade the rule-based trend heuristic once multi-week history is available.

