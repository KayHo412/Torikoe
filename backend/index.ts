import express from 'express';
import type { PedestrianDataSource, PedestrianReading } from './data-sources/types.js';
import { SimulatedPedestrianDataSource } from './data-sources/simulator.js';
import { isRising, RISING_THRESHOLD_PERCENT } from './rising-rule.js';

interface AlertState {
  acknowledged: boolean;
  resolved: boolean;
}

interface DashboardArea {
  id: string;
  name: string;
  readings: number[];
  latestCount: number;
  changePercent: number;
  rising: boolean;
}

interface DashboardAlert {
  id: string;
  areaId: string;
  areaName: string;
  title: string;
  recommendation: string;
  latestCount: number;
  previousCount: number;
  changePercent: number;
  timestamp: string;
  acknowledged: boolean;
  resolved: boolean;
}

function createApi(dataSource: PedestrianDataSource = new SimulatedPedestrianDataSource()) {
  const app = express();
  const alertStates = new Map<string, AlertState>();

  function stateFor(areaId: string): AlertState {
    let state = alertStates.get(areaId);
    if (!state) {
      state = { acknowledged: false, resolved: false };
      alertStates.set(areaId, state);
    }
    return state;
  }

  function buildDashboard() {
    const grouped = new Map<string, PedestrianReading[]>();
    for (const reading of dataSource.getReadings()) {
      const areaReadings = grouped.get(reading.areaId) ?? [];
      areaReadings.push(reading);
      grouped.set(reading.areaId, areaReadings);
    }

    const areas: DashboardArea[] = [];
    const alerts: DashboardAlert[] = [];
    let timestamps: string[] = [];

    for (const [areaId, readings] of grouped) {
      readings.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
      timestamps = readings.map((reading) => reading.timestamp);
      const previous = readings.at(-2)?.peoplePer15Min ?? 0;
      const latestReading = readings.at(-1);
      if (!latestReading) continue;

      const latest = latestReading.peoplePer15Min;
      const changePercent = previous ? Math.round(((latest - previous) / previous) * 100) : 0;
      const rising = isRising(previous, latest);
      const area = {
        id: areaId,
        name: latestReading.areaName,
        readings: readings.map((reading) => reading.peoplePer15Min),
        latestCount: latest,
        changePercent,
        rising,
      };
      areas.push(area);

      if (rising) {
        const state = stateFor(areaId);
        alerts.push({
          id: areaId,
          areaId,
          areaName: area.name,
          title: `Reading rising in ${area.name}`,
          recommendation: `Ask a steward to check ${area.name} and, if needed, help keep pedestrian flow comfortable.`,
          latestCount: latest,
          previousCount: previous,
          changePercent,
          timestamp: latestReading.timestamp,
          acknowledged: state.acknowledged,
          resolved: state.resolved,
        });
      }
    }

    return {
      sourceLabel: dataSource.label,
      rule: `Flag an area when its latest 15-minute sample is at least ${RISING_THRESHOLD_PERCENT}% above the previous sample.`,
      rulePercent: RISING_THRESHOLD_PERCENT,
      timestamps,
      areas,
      latestTotal: areas.reduce((total, area) => total + area.latestCount, 0),
      alerts: alerts.filter((alert) => !alert.resolved),
      generatedAt: new Date().toISOString(),
    };
  }

  app.get('/api/dashboard', (_request, response) => {
    response.json(buildDashboard());
  });

  app.post('/api/alerts/:areaId/:action', (request, response) => {
    const { areaId, action } = request.params;
    const currentAlert = buildDashboard().alerts.find((alert) => alert.areaId === areaId && !alert.resolved);
    if (!currentAlert) {
      response.status(404).json({ error: 'Open alert not found' });
      return;
    }

    if (action === 'acknowledge') {
      stateFor(areaId).acknowledged = true;
    } else if (action === 'resolve') {
      stateFor(areaId).resolved = true;
    } else {
      response.status(400).json({ error: 'Unsupported alert action' });
      return;
    }
    response.json({ ok: true });
  });

  return app;
}

const app = createApi();
const port = Number(process.env.PORT ?? 3001);
app.listen(port, '127.0.0.1', () => {
  console.log(`Torikoe Node.js API listening on http://127.0.0.1:${port}`);
});
