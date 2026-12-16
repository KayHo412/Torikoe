import express from 'express';
import { RealityTwinCsvDataSource } from './data-sources/reality-twin-csv.js';
import { SimulatedPedestrianDataSource } from './data-sources/simulator.js';
import type { PedestrianDataSource, ReplaySlotSummary } from './data-sources/types.js';
import { IncidentStore } from './db.js';
import { evaluateSnapshot } from './rules.js';
import { runSandboxSimulation, SANDBOX_PRESETS, type SimulationRequest } from './sandbox.js';

function createApi() {
  const app = express();
  app.use(express.json());

  const csvSource = new RealityTwinCsvDataSource();
  const simulatedSource = new SimulatedPedestrianDataSource();
  const incidentStore = new IncidentStore();

  function selectSource(sourceParam?: string): PedestrianDataSource {
    if (sourceParam === 'simulated' || !csvSource.hasPedestrianData()) {
      return simulatedSource;
    }
    return csvSource;
  }

  function parseReplayQuery(query: Record<string, unknown>): {
    at?: string;
    index?: number;
    date?: string;
    source?: string;
  } {
    const at = typeof query.at === 'string' && query.at.trim() ? query.at.trim() : undefined;
    const rawIndex = typeof query.index === 'string' ? Number(query.index) : undefined;
    const index = rawIndex !== undefined && Number.isInteger(rawIndex) ? rawIndex : undefined;
    const date = typeof query.date === 'string' && query.date.trim() ? query.date.trim() : undefined;
    const source = typeof query.source === 'string' ? query.source.trim() : undefined;
    return { at, index, date, source };
  }

  function buildDashboard(options?: { at?: string; index?: number; date?: string; source?: string }) {
    const activeSource = selectSource(options?.source);
    const availableDates = activeSource.getAvailableDates?.() ?? [];
    const selectedDate =
      options?.date && availableDates.some((d) => d.date === options.date)
        ? options.date
        : activeSource.getDefaultDate?.();
    const readings = activeSource.getReadings({ at: options?.at, index: options?.index, date: selectedDate });
    const weather = activeSource.getWeather
      ? activeSource.getWeather({ at: options?.at, index: options?.index, date: selectedDate })
      : null;
    const availableTimestamps = activeSource.getAvailableTimestamps?.(selectedDate) ?? [];
    const currentTimestamp =
      readings.at(-1)?.timestamp ?? activeSource.getDefaultTimestamp?.(selectedDate) ?? 'latest';

    const noState = () => ({ acknowledged: false, resolved: false });
    const evaluated = evaluateSnapshot(readings, weather, noState);

    // Record any newly detected surge into the persistent SQLite incident database.
    // Open incidents remain open across later timestamps until staff explicitly click Resolve.
    for (const alert of evaluated.alerts) {
      incidentStore.upsertDetected(alert);
    }
    const persistentAlerts = incidentStore.listAll();
    const currentIndex = availableTimestamps.indexOf(currentTimestamp);

    return {
      sourceLabel: activeSource.getLabelForDate?.(selectedDate) ?? activeSource.label,
      isSimulated: activeSource.isSimulated,
      rule: evaluated.rule,
      rulePercent: evaluated.rulePercent,
      timestamps: evaluated.timestamps,
      areas: evaluated.areas,
      latestTotal: evaluated.latestTotal,
      alerts: persistentAlerts,
      advisories: evaluated.advisories,
      weather: evaluated.weather,
      accessibility: evaluated.accessibility,
      replay: {
        selectedDate,
        availableDates,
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

  app.get('/api/series', (request, response) => {
    const opts = parseReplayQuery(request.query as Record<string, unknown>);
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

    response.json(csvSource.getFullDaySeries(opts.date));
  });

  app.get('/api/timeline', (request, response) => {
    const opts = parseReplayQuery(request.query as Record<string, unknown>);
    if (!csvSource.hasPedestrianData()) {
      response.json({
        sourceLabel: simulatedSource.label,
        selectedDate: undefined,
        availableDates: [],
        defaultTimestamp: '10:30',
        surgeTimestamps: [],
        slots: [],
      });
      return;
    }

    const availableDates = csvSource.getAvailableDates();
    const selectedDate =
      opts.date && availableDates.some((d) => d.date === opts.date)
        ? opts.date
        : csvSource.getDefaultDate();

    const buckets = csvSource.getAvailableBuckets(selectedDate);
    const noState = () => ({ acknowledged: false, resolved: false });
    const slots: ReplaySlotSummary[] = buckets.map((bucket) => {
      const readings = csvSource.getReadings({ index: bucket.index, date: selectedDate });
      const weather = csvSource.getWeather({ index: bucket.index, date: selectedDate });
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
    const defaultTimestamp = csvSource.getDefaultTimestamp(selectedDate);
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
      sourceLabel: csvSource.getLabelForDate(selectedDate),
      selectedDate,
      availableDates,
      defaultTimestamp,
      surgeTimestamps,
      slots,
    });
  });

  app.get('/api/incidents', (_request, response) => {
    response.json({ incidents: incidentStore.listAll() });
  });

  app.get('/api/incidents/export.csv', (_request, response) => {
    const csv = incidentStore.exportCsv();
    response.setHeader('Content-Type', 'text/csv; charset=utf-8');
    response.setHeader('Content-Disposition', 'attachment; filename="torikoe-shift-report.csv"');
    response.send(csv);
  });

  app.delete('/api/incidents', (request, response) => {
    incidentStore.clearAll();
    const opts = parseReplayQuery(request.query as Record<string, unknown>);
    response.json(buildDashboard(opts));
  });

  app.post('/api/alerts/:id/:action', (request, response) => {
    const { id, action } = request.params;
    const opts = parseReplayQuery(request.query as Record<string, unknown>);
    const body = (request.body ?? {}) as { note?: unknown };
    const note = typeof body.note === 'string' ? body.note : null;

    if (action !== 'acknowledge' && action !== 'resolve' && action !== 'reset') {
      response.status(400).json({
        error: {
          code: 'INVALID_ACTION',
          message: 'Unsupported alert action (use acknowledge, resolve, or reset)',
        },
      });
      return;
    }

    const updated = incidentStore.updateStatus(id, action, note);
    if (!updated) {
      response.status(404).json({
        error: {
          code: 'ALERT_NOT_FOUND',
          message: 'Incident not found in database',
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
    const result = runSandboxSimulation(body);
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
