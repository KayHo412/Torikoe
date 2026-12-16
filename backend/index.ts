import express from 'express';
import { RealityTwinCsvDataSource } from './data-sources/reality-twin-csv.js';
import { SimulatedPedestrianDataSource } from './data-sources/simulator.js';
import type { PedestrianDataSource, ReplaySlotSummary } from './data-sources/types.js';
import { evaluateSnapshot, type AlertActionState } from './rules.js';
import { appendSandboxEntrances, runSandboxSimulation, SANDBOX_PRESETS, type SimulationRequest } from './sandbox.js';

function createApi() {
  const app = express();
  app.use(express.json());

  const csvSource = new RealityTwinCsvDataSource();
  const simulatedSource = new SimulatedPedestrianDataSource();

  // Alert state keyed by `${timestamp}::${areaId}` so staff actions stay scoped to each replay slot
  const alertStates = new Map<string, AlertActionState>();

  function selectSource(sourceParam?: string): PedestrianDataSource {
    if (sourceParam === 'simulated' || !csvSource.hasPedestrianData()) {
      return simulatedSource;
    }
    return csvSource;
  }

  function stateKey(slotKey: string, areaId: string): string {
    return `${slotKey}::${areaId}`;
  }

  function stateFor(slotKey: string, areaId: string): AlertActionState {
    const key = stateKey(slotKey, areaId);
    let state = alertStates.get(key);
    if (!state) {
      state = { acknowledged: false, resolved: false };
      alertStates.set(key, state);
    }
    return state;
  }

  function parseReplayQuery(query: Record<string, unknown>): {
    at?: string;
    index?: number;
    source?: string;
    sandboxBaseline?: boolean;
  } {
    const at = typeof query.at === 'string' && query.at.trim() ? query.at.trim() : undefined;
    const rawIndex = typeof query.index === 'string' ? Number(query.index) : undefined;
    const index = rawIndex !== undefined && Number.isInteger(rawIndex) ? rawIndex : undefined;
    const source = typeof query.source === 'string' ? query.source.trim() : undefined;
    const sandboxBaseline = query.sandboxBaseline === '1' || query.sandboxBaseline === 'true';
    return { at, index, source, sandboxBaseline };
  }

  function buildDashboard(options?: { at?: string; index?: number; source?: string; sandboxBaseline?: boolean }) {
    const activeSource = selectSource(options?.source);
    const rawReadings = activeSource.getReadings({ at: options?.at, index: options?.index });
    const readings = options?.sandboxBaseline ? appendSandboxEntrances(rawReadings) : rawReadings;
    const weather = activeSource.getWeather ? activeSource.getWeather({ at: options?.at, index: options?.index }) : null;
    const weatherStations = activeSource.getWeatherStations
      ? activeSource.getWeatherStations({ at: options?.at, index: options?.index })
      : [];
    const transit = activeSource.getTransit ? activeSource.getTransit({ at: options?.at, index: options?.index }) : null;
    const availableTimestamps = activeSource.getAvailableTimestamps?.() ?? [];
    const currentTimestamp =
      readings.at(-1)?.timestamp ?? activeSource.getDefaultTimestamp?.() ?? 'latest';

    const evaluated = evaluateSnapshot(
      readings,
      weather,
      (areaId) => stateFor(currentTimestamp, areaId),
      { transit, weatherStations },
    );
    const currentIndex = availableTimestamps.indexOf(currentTimestamp);

    return {
      sourceLabel: activeSource.label,
      isSimulated: activeSource.isSimulated,
      rule: evaluated.rule,
      rulePercent: evaluated.rulePercent,
      timestamps: evaluated.timestamps,
      areas: evaluated.areas,
      latestTotal: evaluated.latestTotal,
      alerts: evaluated.alerts,
      advisories: evaluated.advisories,
      weather: evaluated.weather,
      weatherStations: evaluated.weatherStations,
      transit: evaluated.transit,
      accessibility: evaluated.accessibility,
      replay: {
        currentTimestamp,
        currentIndex: currentIndex >= 0 ? currentIndex : 0,
        totalSlots: availableTimestamps.length,
        hasPrevious: currentIndex > 0,
        hasNext: currentIndex >= 0 && currentIndex < availableTimestamps.length - 1,
        availableTimestamps,
      },
      generatedAt: new Date().toISOString(),
    };
  }

  app.get('/api/health', (_request, response) => {
    const csvActive = csvSource.hasPedestrianData();
    response.json({
      ok: true,
      mode: csvActive ? 'csv' : 'simulated',
      loadedFiles: csvSource.getLoadedFiles().length,
      availableSlots: csvSource.getAvailableTimestamps().length,
    });
  });

  app.get('/api/dashboard', (request, response) => {
    const opts = parseReplayQuery(request.query as Record<string, unknown>);
    response.json(buildDashboard(opts));
  });

  app.get('/api/series', (_request, response) => {
    if (!csvSource.hasPedestrianData()) {
      const readings = simulatedSource.getReadings();
      const timestamps = Array.from(new Set(readings.map((r) => r.timestamp)));
      const byArea = new Map<string, { id: string; name: string; mapSlot: string; counts: Map<string, number> }>();
      for (const r of readings) {
        const entry = byArea.get(r.areaId) ?? {
          id: r.areaId,
          name: r.areaName,
          mapSlot: r.mapSlot ?? 'center-plaza',
          counts: new Map<string, number>(),
        };
        entry.counts.set(r.timestamp, r.peoplePer15Min);
        byArea.set(r.areaId, entry);
      }
      response.json({
        sourceLabel: simulatedSource.label,
        slots: timestamps.map((timestamp, index) => ({ index, timestamp, bucketIso: timestamp })),
        areas: Array.from(byArea.values()).map((a) => ({
          id: a.id,
          name: a.name,
          mapSlot: a.mapSlot,
          counts: timestamps.map((t) => a.counts.get(t) ?? null),
        })),
      });
      return;
    }

    response.json(csvSource.getFullDaySeries());
  });

  app.get('/api/timeline', (_request, response) => {
    if (!csvSource.hasPedestrianData()) {
      response.json({
        sourceLabel: simulatedSource.label,
        defaultTimestamp: '10:30',
        surgeTimestamps: [],
        slots: [],
      });
      return;
    }

    const buckets = csvSource.getAvailableBuckets();
    const noState = () => ({ acknowledged: false, resolved: false });
    const slots: ReplaySlotSummary[] = buckets.map((bucket) => {
      const readings = csvSource.getReadings({ index: bucket.index });
      const weather = csvSource.getWeather({ index: bucket.index });
      const evaluated = evaluateSnapshot(readings, weather, noState);
      return {
        index: bucket.index,
        timestamp: bucket.label,
        bucketIso: bucket.bucketIso,
        totalPeoplePer15Min: evaluated.latestTotal,
        risingAreaIds: evaluated.areas.filter((a) => a.rising).map((a) => a.id),
        alertCount: evaluated.alerts.filter((a) => !a.resolved).length,
        temperatureC: weather?.temperatureC ?? null,
        windSpeedMs: weather?.windSpeedMs ?? null,
      };
    });

    // Keep only the first slot of each contiguous rising run, capped to 6 (always preserving defaultTimestamp if surging)
    const defaultTimestamp = csvSource.getDefaultTimestamp();
    const runStarts: ReplaySlotSummary[] = [];
    for (let i = 0; i < slots.length; i += 1) {
      if (slots[i].alertCount > 0 && (i === 0 || slots[i - 1].alertCount === 0)) {
        runStarts.push(slots[i]);
      }
    }
    let surgeTimestamps = runStarts
      .slice()
      .sort((a, b) => b.totalPeoplePer15Min - a.totalPeoplePer15Min)
      .slice(0, 6)
      .sort((a, b) => a.index - b.index)
      .map((s) => s.timestamp);

    const defaultSlot = slots.find((s) => s.timestamp === defaultTimestamp);
    if (defaultSlot && defaultSlot.alertCount > 0 && !surgeTimestamps.includes(defaultTimestamp)) {
      surgeTimestamps = [...surgeTimestamps.slice(0, 5), defaultTimestamp].sort((a, b) => a.localeCompare(b));
    }

    response.json({
      sourceLabel: csvSource.label,
      defaultTimestamp,
      surgeTimestamps,
      slots,
    });
  });

  app.post('/api/alerts/:areaId/:action', (request, response) => {
    const { areaId, action } = request.params;
    const opts = parseReplayQuery(request.query as Record<string, unknown>);
    const dashboard = buildDashboard(opts);
    const slotKey = dashboard.replay.currentTimestamp;

    if (action === 'reset') {
      alertStates.delete(stateKey(slotKey, areaId));
      response.json(buildDashboard(opts));
      return;
    }

    const currentAlert = dashboard.alerts.find((alert) => alert.areaId === areaId);
    if (!currentAlert) {
      response.status(404).json({
        error: {
          code: 'ALERT_NOT_FOUND',
          message: 'Alert not found for this area and timestamp',
        },
      });
      return;
    }

    if (action === 'acknowledge') {
      stateFor(slotKey, areaId).acknowledged = true;
    } else if (action === 'resolve') {
      const state = stateFor(slotKey, areaId);
      state.acknowledged = true;
      state.resolved = true;
    } else {
      response.status(400).json({
        error: {
          code: 'INVALID_ACTION',
          message: 'Unsupported alert action (use acknowledge, resolve, or reset)',
        },
      });
      return;
    }

    response.json(buildDashboard(opts));
  });

  app.get('/api/simulate/presets', (_request, response) => {
    response.json({ presets: SANDBOX_PRESETS });
  });

  app.post('/api/simulate', (request, response) => {
    const body = (request.body ?? {}) as SimulationRequest;
    const preset = body.presetId
      ? SANDBOX_PRESETS.find((p) => p.id === body.presetId)
      : undefined;

    const requestedAt = body.baseTimestamp ?? preset?.baseTimestamp ?? '15:30';
    const activeSource = selectSource();
    const baseReadings = activeSource.getReadings({ at: requestedAt });
    const baseWeather = activeSource.getWeather ? activeSource.getWeather({ at: requestedAt }) : null;
    const baseWeatherStations = activeSource.getWeatherStations
      ? activeSource.getWeatherStations({ at: requestedAt })
      : [];
    const baseTransit = activeSource.getTransit ? activeSource.getTransit({ at: requestedAt }) : null;
    const resolvedTimestamp = baseReadings.at(-1)?.timestamp ?? requestedAt;

    const result = runSandboxSimulation(baseReadings, baseWeather, body, resolvedTimestamp, {
      transit: baseTransit,
      weatherStations: baseWeatherStations,
    });
    response.json({
      ...result,
      generatedAt: new Date().toISOString(),
    });
  });

  app.get('/api/sensors', (_request, response) => {
    response.json({
      sourceLabel: csvSource.hasPedestrianData() ? csvSource.label : simulatedSource.label,
      dataDirectory: 'backend/data/reality-twin',
      files: csvSource.getLoadedFiles(),
      sensors: csvSource.getLoadedSensors(),
    });
  });

  app.post('/api/sensors/reload', (_request, response) => {
    csvSource.reload();
    response.json({
      ok: true,
      loadedCount: csvSource.getLoadedSensors().length,
      loadedFiles: csvSource.getLoadedFiles().length,
      availableTimestamps: csvSource.getAvailableTimestamps(),
    });
  });

  return app;
}

const app = createApi();
const port = Number(process.env.PORT ?? 3001);
app.listen(port, '127.0.0.1', () => {
  console.log(`Torikoe Node.js API listening on http://127.0.0.1:${port}`);
});
