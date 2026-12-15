import express from 'express';
import { RealityTwinCsvDataSource } from './data-sources/reality-twin-csv.js';
import { SimulatedPedestrianDataSource } from './data-sources/simulator.js';
import type { PedestrianDataSource, ReplaySlotSummary } from './data-sources/types.js';
import { evaluateSnapshot, type AlertActionState } from './rules.js';
import { runSandboxSimulation, SANDBOX_PRESETS, type SimulationRequest } from './sandbox.js';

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
  } {
    const at = typeof query.at === 'string' && query.at.trim() ? query.at.trim() : undefined;
    const rawIndex = typeof query.index === 'string' ? Number(query.index) : undefined;
    const index = rawIndex !== undefined && Number.isInteger(rawIndex) ? rawIndex : undefined;
    const source = typeof query.source === 'string' ? query.source.trim() : undefined;
    return { at, index, source };
  }

  function buildDashboard(options?: { at?: string; index?: number; source?: string }) {
    const activeSource = selectSource(options?.source);
    const readings = activeSource.getReadings({ at: options?.at, index: options?.index });
    const weather = activeSource.getWeather ? activeSource.getWeather({ at: options?.at, index: options?.index }) : null;
    const availableTimestamps = activeSource.getAvailableTimestamps?.() ?? [];
    const currentTimestamp =
      readings.at(-1)?.timestamp ?? activeSource.getDefaultTimestamp?.() ?? 'latest';

    const evaluated = evaluateSnapshot(readings, weather, (areaId) => stateFor(currentTimestamp, areaId));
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

  app.get('/api/dashboard', (request, response) => {
    const opts = parseReplayQuery(request.query as Record<string, unknown>);
    response.json(buildDashboard(opts));
  });

  app.get('/api/timeline', (_request, response) => {
    if (!csvSource.hasPedestrianData()) {
      response.json({
        sourceLabel: simulatedSource.label,
        defaultTimestamp: '10:30',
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
        alertCount: evaluated.alerts.length,
        temperatureC: weather?.temperatureC ?? null,
        windSpeedMs: weather?.windSpeedMs ?? null,
      };
    });

    response.json({
      sourceLabel: csvSource.label,
      defaultTimestamp: csvSource.getDefaultTimestamp(),
      surgeTimestamps: slots.filter((s) => s.alertCount > 0).map((s) => s.timestamp),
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
      response.json({ ok: true, timestamp: slotKey });
      return;
    }

    const currentAlert = dashboard.alerts.find((alert) => alert.areaId === areaId && !alert.resolved);
    if (!currentAlert) {
      response.status(404).json({ error: 'Open alert not found for this area and timestamp' });
      return;
    }

    if (action === 'acknowledge') {
      stateFor(slotKey, areaId).acknowledged = true;
    } else if (action === 'resolve') {
      stateFor(slotKey, areaId).resolved = true;
    } else {
      response.status(400).json({ error: 'Unsupported alert action (use acknowledge, resolve, or reset)' });
      return;
    }

    response.json({ ok: true, timestamp: slotKey });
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
    const resolvedTimestamp = baseReadings.at(-1)?.timestamp ?? requestedAt;

    const result = runSandboxSimulation(baseReadings, baseWeather, body, resolvedTimestamp);
    response.json({
      ...result,
      generatedAt: new Date().toISOString(),
    });
  });

  app.get('/api/sensors', (_request, response) => {
    response.json({
      sourceLabel: csvSource.hasPedestrianData() ? csvSource.label : simulatedSource.label,
      dataDirectory: 'backend/data/reality-twin',
      sensors: csvSource.getLoadedSensors(),
    });
  });

  app.post('/api/sensors/reload', (_request, response) => {
    csvSource.reload();
    response.json({
      ok: true,
      loadedCount: csvSource.getLoadedSensors().length,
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
