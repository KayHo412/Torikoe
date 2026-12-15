# Torikoe — Frontend Note

> Honest status: this is a **hackathon prototype**. It works for a demo, but it has no automated tests and no i18n, and some logic is placeholder (noted below).

---

## 0. What this is

- React 19 + Vite 8 + TypeScript + Tailwind CSS v4.
- Runtime dependencies: `recharts` (charts), `lucide-react` (icons), `motion` (small animations).
- Two workspaces: **Today's Data** (CSV replay) and **What-If Sandbox** (simulation), plus a **Data Sources** modal opened from the sidebar footer.
- All data comes from `/api/*`. If the API is unreachable, a bundled demo dataset that follows the same contract is used, with a visible amber badge.

---

## 1. Dropping it into your project

### 1.1 Vite config

`vite.config.ts` was generated inside Figma Make. It imports `./.figma/make/site.json` and defines several `figma*` dev plugins. Outside Figma Make, replace it with a minimal config:

```ts
// vite.config.ts
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
  server: {
    port: 5173,
    proxy: { '/api': { target: 'http://127.0.0.1:3001', changeOrigin: true } },
  },
})
```

The page title and meta description were set via `.figma/make/site.json`; move them into `index.html` if you drop that file.

### 1.2 The proxy only exists in `vite dev`

For `vite build` / `vite preview`, either:

- serve `dist/` from the same origin as the backend (Express `static`, or nginx `location /api { proxy_pass http://127.0.0.1:3001; }`), or
- add `VITE_API_BASE` (see §3.2).

### 1.3 Fonts

Inter, Inter Tight and JetBrains Mono are loaded from Google Fonts at the top of `src/index.css`. On an offline venue network they silently fall back to system fonts. Self-host them if needed (e.g. `@fontsource/inter`).

### 1.4 Files you'll touch

| Path | What it is |
| --- | --- |
| `src/api/types.ts` | Hand-copied API contract. Replace with shared or generated types. |
| `src/api/client.ts` | `fetch` wrapper, 2.5 s timeout, live → mock fallback, API-mode store. |
| `src/api/mock/*` | Demo dataset (one day, 11:00–20:00, 37 slots, 5 corridors) and an engine imitating the backend rules. |
| `src/components/map/mapLayout.ts` | Map geometry: stalls, landmarks, corridor paths per `mapSlot`. |
| `src/components/map/KeskustoriMap.tsx` | SVG schematic + HTML chips. |
| `src/hooks/useTodayData.ts` | Timeline, per-slot dashboard cache, prefetch, alert actions. |
| `src/features/today/*` | Replay strip, KPI cards, attention panel, chart. |
| `src/features/sandbox/*` | Presets, controls, response panel, projection, robot preview (`robotLogic.ts`). |
| `src/features/sources/DataSourcesView.tsx` | Data Sources modal content. |

---

## 2. How the frontend talks to the backend

| View | Calls | When |
| --- | --- | --- |
| Today's Data | `GET /api/timeline` | Once on mount. |
| | `GET /api/dashboard?index=i` | For the selected slot, plus the next slot (prefetch for playback). |
| | `GET /api/dashboard?index=i` for **every** slot | In the background, in batches of 4 (~37 requests). Used for the "Full day" chart and the daily max that drives map colours. Replace with `/api/series` (BackendProposal §2.1). |
| | `POST /api/alerts/:areaId/:action?at=HH:MM` | Acknowledge / Resolve / Reset. The UI updates optimistically. |
| What-If Sandbox | `GET /api/simulate/presets`, `GET /api/timeline` | Once on mount. |
| | `GET /api/dashboard?at=HH:MM` | Baseline for the chosen base time, cached per time. |
| | `POST /api/simulate` | On every control change, debounced **150 ms**. Stale responses are dropped. |
| Data Sources | `GET /api/sensors`, `GET /api/dashboard?at=16:15` | When the modal opens. `16:15` is hardcoded (see §3.7). |
| | `POST /api/sensors/reload` | "Reload CSVs" button. |

### 2.1 Mock fallback behaviour — read this

- **Triggered by:** a timeout (2.5 s), a non-2xx status, or a response that is not `application/json`.
- **Sticky:** once triggered, the whole session uses the demo dataset. `/api/timeline` is probed every 30 s; on success the client switches back to live for new requests.
- **Visible:** the badge changes to "Demo dataset · backend offline".
- **Risk:** in a real deployment, one transient backend error silently swaps operators onto fake data. It is labelled, but it is still wrong for real operations. Fix it with §3.1 and §3.3.

---

## 3. Adjustments you should make yourself

In priority order.

### 3.1 Disable the mock outside demos

```ts
// src/api/client.ts
const MOCK_ENABLED = import.meta.env.VITE_ENABLE_MOCK === 'true'

async function call<T>(path: string, mock: () => Promise<T>, init?: RequestInit): Promise<T> {
  if (mode !== 'mock') {
    try {
      const data = await liveFetch<T>(path, init)
      setMode('live')
      return data
    } catch (err) {
      if (!MOCK_ENABLED) throw err   // let the view show an error + retry
      setMode('mock')
      startRetry()
    }
  }
  return mock()
}
```

With `VITE_ENABLE_MOCK` unset, put the mock import behind a dynamic `import()` so it drops out of the production bundle.

### 3.2 `VITE_API_BASE`

Prefix fetches with `import.meta.env.VITE_API_BASE ?? ''` in `liveFetch`, so the build works without the Vite proxy.

### 3.3 Retry before declaring the backend offline

Retry a failed request once. Treat 4xx as a bug to surface (bad parameters), and only network errors or 5xx as "backend down".

### 3.4 Use `/api/series` when it exists

Remove the per-slot prefetch loop in `src/hooks/useTodayData.ts` and feed `ActivityChart` and the map's `maxRef` from the series response.

### 3.5 Refresh after "Reload CSVs"

After `POST /api/sensors/reload`, Today's Data keeps its cached timeline and dashboards until the page is reloaded. Add a shared refresh signal (a React context or a simple event) that clears the cache in `useTodayData` and re-fetches the timeline. **Until then: refresh the browser after reloading CSVs.**

### 3.6 "EET" is hardcoded

`src/features/today/ReplayStrip.tsx` prints "EET". That is correct in December only. Derive it from `bucketIso`:

```ts
new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Helsinki', timeZoneName: 'short' })
  .formatToParts(new Date(bucketIso)).find((p) => p.type === 'timeZoneName')?.value
```

### 3.7 Hardcoded `16:15`

`DataSourcesView.tsx` (method notes) and `SandboxView.tsx` (fallback base time) use `16:15`. Use `timeline.defaultTimestamp` instead.

### 3.8 Map geometry

- New corridors must use a `mapSlot` from the enum to appear on the map. Several corridors on the same slot are offset automatically (`stack` in `SLOTS`).
- To place a counter accurately, edit `SLOTS` in `mapLayout.ts`. Coordinates are in the **pixel space of the 2026 Joulutori PDF map** (≈ 1950 × 1240).
- Stalls and landmarks are hand-traced from that PDF. If the market layout changes, they must be redrawn. Positions are approximate, which is why the "illustrative schematic, not a navigational or safety map" disclaimer stays.

### 3.9 Flow colour scale

It is relative: day max × 1.3 on Today's Data, and the baseline window max × 1.3 in the Sandbox. Switch to `capacityPer15Min` when the backend provides it (BackendProposal §2.3).

### 3.10 Robot logic is placeholder

`src/features/sandbox/robotLogic.ts` uses invented thresholds:

- a corridor is "busy" if its 15-minute projection is ≥ 1.3 × baseline and ≥ 40, or it has a medium/high alert;
- HOLD if wind > 15 m/s or wind chill < −25 °C, or a planned-route sensor is offline;
- REROUTE if the planned route is busy and the southern service lane is clear.

Move this to the backend (BackendProposal §2.9) or present it clearly as a demo.

### 3.11 Language

City staff will most likely want Finnish (and possibly Swedish). All strings are inline English. Add i18n (e.g. `react-i18next`) before any pilot.

### 3.12 Auth

There is no login. Acknowledge and resolve are available to anyone who can reach the page.

---

## 4. Known limitations (honest list)

- **Missing vs zero** is only fully correct for the latest interval and in the "Full day" chart. Inside the 5-slot window, a missing reading from the backend shows as `0`, until the backend exposes nullable readings (BackendProposal §2.2).
- **"New" badges** in the Sandbox compare alerts by `areaId|severity` and advisories by `category|areaId`. A severity change on the same corridor therefore shows as "New".
- **Sandbox alerts** have no Acknowledge/Resolve, by design: they are hypothetical.
- **Totals** in the KPI card are the sum of corridor counts. The same visitor can be counted on several corridors. The UI says "sensor counts, not unique visitors"; keep that wording in your pitch.
- **No automated tests**, no React error boundary, and only simple error messages.
- **Bundle size:** the main chunk is ≈ 1 MB minified (≈ 330 KB gzipped) because Recharts and Motion are not code-split. Fine on a laptop, slow on mobile data.
- **Accessibility:**
  - Keyboard: all controls are reachable.
  - Colour: severity is always shown with text and icons as well as colour.
  - Screen readers: the map is one SVG with an `aria-label`; individual corridors are not navigable.
- **Layout** targets 1280–1920 px laptops. Tablet works; phone is cramped. On screens narrower than 1536 px, the Sandbox "Live system response" panel sits below the map instead of beside it.
- **Timezone/date:** the frontend displays the date from `bucketIso` and treats `at` as `HH:MM` for a single day, so multi-day replay isn't supported.