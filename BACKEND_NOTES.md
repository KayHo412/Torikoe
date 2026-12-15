# Torikoe — Backend Proposal

> Companion document: [FrontendNote.md](./FrontendNote.md)
>
> Audience: the backend team connecting the Reality Twin CSV service (`/api`, port 3001) to the Torikoe frontend.
> Scope: what the backend must confirm or add for this frontend to work correctly, what would make it better, and what changes for real-world use. This is a hackathon prototype; items are marked accordingly.

---

## 0. TL;DR

- **Must confirm (blockers):** response shapes for presets, sensors and alert actions; JSON `Content-Type` on every response (including errors); simulate override semantics; simulate latency.
- **Strongly recommended:** a `GET /api/series` endpoint (removes ~37 requests per page load), nullable readings, persisted alert state, `GET /api/health`, optional per-corridor capacity.
- **Real-world:** live ingestion instead of daily CSV, absolute thresholds with hysteresis, auth + audit log for acknowledge/resolve, explicit date/timezone handling, backtested projection.

---

## 1. Must-confirm — contract gaps the frontend filled with assumptions

The contract you shared does not define every shape. The frontend (see `src/api/types.ts`) assumed the following. Please either match it or tell the frontend what to change.

| Endpoint / field | Frontend assumes | Why it matters | Action |
| --- | --- | --- | --- |
| `GET /api/simulate/presets` | `{ presets: Array<{ id, name, description, baseTimestamp?, areaOverrides?, weatherOverrides?, icon? }> }` | On click, the frontend copies `areaOverrides` / `weatherOverrides` into the sliders. If they are missing, sliders won't reflect the preset. | Return the override values with each preset. `icon` is optional (`sun`, `users`, `snow`, `zap`, `wifi-off`); otherwise the icon is chosen by `id`. |
| `GET /api/sensors` | `{ files: Array<{ fileName, sensorIds: string[], rowCount, firstTimestamp?, lastTimestamp?, gaps?: Array<{ sensorId?, from, to }> }> }` | Any other shape renders an empty table (no crash, but useless). | Match it, or send your shape and the frontend adapts. |
| `POST /api/alerts/:areaId/:action?at=` | Any JSON. If the body has `areas` and `replay` it is used as the new dashboard; otherwise the frontend refetches `GET /api/dashboard?index=`. | Saves a round trip. | Return the updated `DashboardResponse`. |
| Alert identity | Actions are keyed by `areaId`; alert `id` is used as the React key. | Two alerts for the same area in the same slot would be ambiguous. Unstable ids cause flicker/re-animation. | Guarantee ≤ 1 alert per area per slot, **or** add `POST /api/alerts/by-id/:alertId/:action`. Make `id` stable, e.g. `${areaId}@${timestamp}`. |
| `Content-Type` | Every response is `application/json`, including errors. | The client treats **non-2xx or non-JSON** as "backend down" and switches the whole session to the bundled demo dataset (30 s re-probe). A single 500 currently flips the UI to demo data — see FrontendNote §3. | Always JSON. Errors: `{ "error": { "code": "BAD_TIMESTAMP", "message": "…" } }` with a 4xx/5xx status. |
| Latency | Client timeout is **2.5 s** per request. | Slider changes fire `POST /api/simulate` after a **150 ms** debounce while dragging. | Keep `/api/simulate` well under 300 ms (precompute the baseline per slot). |
| `timeline.slots[].alertCount` | Drives amber ticks on the replay slider. | Unclear whether `info` alerts count. | Recommend excluding `info` (the "Open alerts" card excludes it too). |
| `baselineComparison.*AlertCount` | Shown as "Alerts before → after". | Same `info` question. | Exclude `info`, consistently with the above. |
| `surgeTimestamps` | Rendered as chips in one row. | Many chips wrap and clutter. | Keep it to **≤ 6**, using the first slot of each rising run, not every rising slot. |
| `mapSlot` | Unknown values are **not drawn** on the map (still counted in KPIs and charts). `ambient` is excluded from corridors. Several areas may share a slot (offset automatically). | New CSVs must map to an existing slot to appear on the map. | Use the enum. Ask the frontend for a new slot geometry if a counter is in a genuinely new place. |
| `direction` | Parsed for the keywords `north/south/east/west/in/out/both` to orient flow arrows. | Free text like "towards theatre" gives a default arrow. | Use those words, e.g. `eastbound`, `inbound`, `both`. |
| `timestamps` / `readings` | May be shorter than 5 at the start of the day; must be the same length and aligned (oldest → newest). | Charts index them together. | Confirm. |

### 1.1 `POST /api/simulate` — exactly what the frontend sends

```jsonc
{
  "baseTimestamp": "15:30",
  // Only sent while the preset is unmodified. Omitted after any slider change.
  "presetId": "walkway-surge",
  // Always sent (possibly {}). Already contains the preset's values — the frontend copied them.
  "areaOverrides": {
    "keskustori-b-north-southbound": { "deltaPeople": 24 },
    "keskustori-d-south-eastbound": { "deltaPeople": 0, "forceOffline": false }, // after a reset
    "keskustori-a-west-eastbound": {}                                            // after "clear"
  },
  // Always sent (possibly {}). May contain only one of the two fields.
  "weatherOverrides": { "temperatureC": -15 }
}
```

**Required backend rule:** request overrides are authoritative. `presetId` is a label/default only — **do not apply the preset's overrides on top**, or the effect doubles. Empty objects or zero values mean "no change". Clamp results to `≥ 0`. `deltaPeople` ranges from −50 to +150.

`multiplier` exists as an optional field in the frontend types, but no control sends it. Ignore it, or support it as `latest × multiplier`.

---

## 2. Strongly recommended additions

### 2.1 `GET /api/series` (or extend `/api/timeline`)

Today's Data currently prefetches `GET /api/dashboard?index=i` for **every slot** (≈ 37 requests, in batches of 4) after each page load. It needs them for the "Full day" chart and for the per-corridor daily maximum that drives map colours. One endpoint replaces all of that:

```jsonc
// GET /api/series?date=2026-12-13
{
  "timestamps": ["11:00", "11:15", "…", "20:00"],
  "areas": [
    {
      "id": "keskustori-b-north-southbound",
      "name": "North walkway",
      "mapSlot": "north-walkway",
      "values": [41, 44, null, 52],   // null = no data, 0 = counted nobody
      "samples": [15, 15, 0, 13]       // one-minute samples per interval
    }
  ]
}
```

Frontend change once this exists: about 30 lines in `src/hooks/useTodayData.ts` and `src/features/today/ActivityChart.tsx`.

### 2.2 Nullable readings

`EvaluatedArea.readings` is `number[]`, so a missing interval **inside** the 5-slot window looks identical to a real zero. Only the latest interval is distinguishable (via `offline` / `sampleCount`). The UI promises "missing ≠ zero", so please do one of:

- `readings: (number | null)[]`, or
- add `readingSamples: number[]` aligned with `readings`.

### 2.3 Per-corridor reference values

Map colour is currently **relative**: on Today's Data a corridor's level is `latest / (day max × 1.3)`. As a result every daily peak looks amber, and a quiet day still looks "busy" at its own peak. An optional absolute reference would make it honest:

```ts
area.capacityPer15Min?: number // agreed with stewards, based on walkway width
```

The frontend would use it when present and fall back to the relative scale otherwise.

### 2.4 Persisted alert state

Acknowledge and resolve are per `at` slot. If they are held in memory, they are lost on restart and on `POST /api/sensors/reload`.

- Hackathon: a JSON file is fine. Afterwards: SQLite storing `{ alertId, state, at, date, by?, ts }`.
- Decide the policy: does a resolved alert stay resolved if the same condition fires again in the next slot? Today it re-fires per slot, which is defensible but should be intentional.

### 2.5 `GET /api/health`

```json
{
  "ok": true,
  "dataDate": "2026-12-13",
  "loadedFiles": 6,
  "lastReloadAt": "2026-12-13T09:58:02+02:00",
  "latestBucketIso": "2026-12-13T20:00:00+02:00"
}
```

This lets the frontend show "CSV from 13.12.2026, reloaded 09:58" instead of a date guessed from `bucketIso`, and gives a cheap probe instead of `/api/timeline`.

### 2.6 Richer reload response

`POST /api/sensors/reload` → `{ ok, files, sensors, gaps, warnings: string[] }`. Warnings cover malformed rows, unknown sensor IDs, duplicate timestamps and timezone mismatches. Dropping a bad CSV during a live demo should produce a visible warning, not silence.

### 2.7 One source of truth for types

The frontend keeps a hand-copied contract in `src/api/types.ts`; it will drift. Options:

- publish OpenAPI and generate TypeScript types, or
- move `types.ts` to a shared package that both sides import.

Add a small contract test that calls each endpoint and validates the response (zod or JSON Schema).

### 2.8 CORS

Not needed while the Vite dev proxy serves `/api`. If the built frontend is hosted on another origin, allow only that origin.

### 2.9 (Optional) Robot decisions on the backend

HOLD / MOVE / REROUTE is currently decided **client-side** with invented thresholds (`src/features/sandbox/robotLogic.ts`). If this should be presented as "Torikoe's decision", move it to the backend:

```ts
// POST /api/robot/plan  (body: same as /api/simulate)
{ decision: 'HOLD' | 'MOVE' | 'REROUTE', reason: string, via: string,
  steps: Array<{ areaId: string, status: 'clear' | 'busy' | 'offline', route: 'planned' | 'alternative' }>,
  command: { unit: string, cmd: string, ttlSeconds: number, simulated: true } }
```

---

## 3. Real-world readiness (after the hackathon)

| Topic | Problem today | Proposal |
| --- | --- | --- |
| **Ingestion** | Daily CSV drops make it a replay tool, not an operations tool. | Ingest Reality Twin data continuously (stream, or poll at least every minute). **Unknown to the frontend author:** what API Tampere's Reality Twin exposes and under which access terms. Check this with the city first. Keep the CSV path for replay, demos and backtesting. |
| **Thresholds** | A percentage rise alone (≥ 25 %, min. 20 readings) is noisy at low volumes and misses slowly building crowding. | Combine a relative rise with an **absolute level per corridor**, based on counter placement and walkway width. Pedestrian Level-of-Service (people per metre per minute) is a reasonable starting point, calibrated with stewards on site. |
| **Flapping** | An alert can appear, vanish and reappear every 15 minutes. | Hysteresis: raise after 2 consecutive intervals (or one very large jump), clear only below a lower threshold. |
| **Counts ≠ people** | Directional counters double-count across corridors and cannot measure density. | Keep "sensor counts per corridor per 15 min" wording in every output. Never derive "people in the square". |
| **Sensor health** | Only "no data" and "partial samples" are detected. | Also detect stuck values (same count for N intervals) and implausible jumps. Suppress alerts during expected gaps (overnight, outside market hours 11–19 / restaurant to 20). |
| **Time** | `at=HH:MM` is ambiguous across days. "EET" is assumed. | Store UTC, render `Europe/Helsinki` (EET UTC+2 in winter, EEST UTC+3 in summer). Add `date=YYYY-MM-DD` to `/dashboard`, `/simulate` and `/alerts`, or accept `bucketIso`. |
| **Projection** | The damped-linear heuristic has never been validated. | Backtest on historical CSVs: mean absolute error, and hit/false-alarm rate for `willTriggerNextInterval`. Publish the numbers next to the feature. Keep the "heuristic, not ML" label. |
| **Weather** | Advisory thresholds are invented (demo: wind chill ≤ −18 °C / ≤ −27 °C, wind ≥ 10 / ≥ 15 m/s). | Wind chill uses the standard JAG/TI formula (valid for T ≤ 10 °C and wind > 1.3 m/s ≈ 4.8 km/h). Agree the thresholds with the event organiser's safety plan. |
| **Auth & audit** | Anyone who can reach the page can acknowledge or resolve. | Staff identity (city SSO, or an event PIN as a minimum) plus an audit log of who did what and when. Read-only dashboards can stay open on the internal network. |
| **Privacy / GDPR** | Only aggregated counts are used, which is low-risk. | Document that no personal data or images are processed, and keep raw retention short. |
| **Robots / physical actions** | Fully simulated. | Torikoe should **advise only**. A real integration goes through the robot vendor's fleet-management API, and safety (obstacle detection, emergency stop) stays on the robot. Commands must be idempotent and carry a TTL, and the robot must default to HOLD if Torikoe is unreachable. |
| **Operations** | Single process, in-memory state. | Run as a service (systemd or Docker) with structured logs, `/api/health` monitoring and backups of the alert database. |

---

## 4. Suggested priority for the hackathon

- [ ] Confirm the shapes in §1, including JSON errors and the simulate override rule.
- [ ] Add `GET /api/series` (§2.1).
- [ ] Make readings nullable (§2.2).
- [ ] Persist alert state in a JSON file or SQLite (§2.4).
- [ ] Add `GET /api/health` (§2.5).
- [ ] Optional: `capacityPer15Min` per corridor (§2.3).

Everything in §3 is post-hackathon work. Say so honestly if the jury asks.
