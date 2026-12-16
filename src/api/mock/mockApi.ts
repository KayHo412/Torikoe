import type {
  AlertAction,
  DashboardResponse,
  SandboxPreset,
  SensorsResponse,
  SeriesResponse,
  SimulateRequest,
  SimulateResponse,
  TimelineResponse,
} from '../types'
import { DEMO_AREAS, DEMO_DATE, STATION, TIMESTAMPS } from './dataset'
import { evaluate, indexOf, type AlertState } from './engine'

const alertState: AlertState = new Map()
const delay = <T,>(v: T, ms = 90) => new Promise<T>((r) => setTimeout(() => r(v), ms))

const A = {
  northwest: 'northwest-entrance',
  northeast: 'northeast-entrance',
  southeast: 'southeast-entrance',
}

const PRESETS: SandboxPreset[] = [
  {
    id: 'normal-afternoon',
    name: 'Normal Afternoon',
    description: 'A typical late afternoon. Steady flows, light frost, all sensors reporting.',
    baseTimestamp: '17:30',
    icon: 'sun',
  },
  {
    id: 'walkway-surge',
    name: 'Northwest Surge (+45%)',
    description: 'A tram arrives and a choir starts on stage, sending a wave toward Northwest Entrance.',
    baseTimestamp: '15:30',
    areaOverrides: { [A.northwest]: { deltaPeople: 24 } },
    icon: 'users',
  },
  {
    id: 'extreme-winter',
    name: 'Arctic Wind (−15 °C, 9 m/s)',
    description: 'A cold front from the lake drops the temperature and raises the wind.',
    baseTimestamp: '15:30',
    weatherOverrides: { temperatureC: -15, windSpeedMs: 9 },
    icon: 'snow',
  },
  {
    id: 'combined-peak',
    name: 'Combined Peak Rush',
    description: 'Saturday peak meets harsh cold: surges on two entrances while wind chill drops.',
    baseTimestamp: '16:15',
    areaOverrides: { [A.northwest]: { deltaPeople: 60 }, [A.southeast]: { deltaPeople: 45 } },
    weatherOverrides: { temperatureC: -18, windSpeedMs: 11 },
    icon: 'zap',
  },
  {
    id: 'sensor-failure',
    name: 'Sensor Dropout',
    description: 'The Northwest Entrance counter drops offline just as activity picks up nearby.',
    baseTimestamp: '15:30',
    areaOverrides: { [A.northwest]: { forceOffline: true }, [A.northeast]: { deltaPeople: 45 } },
    icon: 'wifi-off',
  },
]

function timeline(): TimelineResponse {
  const slots = TIMESTAMPS.map((ts, i) => {
    const d = evaluate(i, { alertState })
    return {
      index: i,
      timestamp: ts,
      bucketIso: `${DEMO_DATE}T${ts}:00+02:00`,
      totalPeoplePer15Min: d.latestTotal,
      risingAreaIds: d.areas.filter((a) => a.rising).map((a) => a.id),
      alertCount: d.alerts.filter((a) => !a.resolved && a.severity !== 'info').length,
      temperatureC: d.weather?.temperatureC ?? null,
      windSpeedMs: d.weather?.windSpeedMs ?? null,
      _high: d.alerts.some((a) => a.severity === 'high'),
    }
  })
  const surge: string[] = []
  slots.forEach((s, i) => {
    if (s.risingAreaIds.length > 0 && !(i > 0 && slots[i - 1].risingAreaIds.length > 0)) surge.push(s.timestamp)
  })
  return {
    sourceLabel: 'Reality Twin CSV replay · demo export',
    defaultTimestamp: '16:15',
    surgeTimestamps: surge.slice(0, 5),
    slots: slots.map(({ _high, ...s }) => s),
  }
}

function simulate(req: SimulateRequest): SimulateResponse {
  const idx = indexOf(req.baseTimestamp)
  const preset = PRESETS.find((p) => p.id === req.presetId)
  const areaOverrides = req.areaOverrides ?? preset?.areaOverrides
  const weatherOverrides = req.weatherOverrides ?? preset?.weatherOverrides
  const base = evaluate(idx)
  const sim = evaluate(idx, { areaOverrides, weatherOverrides, simulated: true })
  const { replay: _r, ...rest } = sim
  const count = (d: DashboardResponse) => d.alerts.filter((a) => a.severity !== 'info').length
  return {
    ...rest,
    presetApplied: preset?.id ?? null,
    baseTimestamp: TIMESTAMPS[idx],
    baselineComparison: {
      baselineTotal: base.latestTotal,
      simulatedTotal: sim.latestTotal,
      deltaTotal: sim.latestTotal - base.latestTotal,
      baselineAlertCount: count(base),
      simulatedAlertCount: count(sim),
      baselineWindChillC: base.weather?.windChillC ?? null,
      simulatedWindChillC: sim.weather?.windChillC ?? null,
    },
  }
}

function sensors(): SensorsResponse {
  return {
    files: [
      ...DEMO_AREAS.map((a) => {
        const gaps: Array<{ sensorId?: string; from: string; to: string }> = []
        let startGap: number | null = null
        a.counts.forEach((c, i) => {
          if (c === null && startGap === null) startGap = i
          if (c !== null && startGap !== null) {
            gaps.push({ sensorId: a.sensorId, from: TIMESTAMPS[startGap], to: TIMESTAMPS[i] })
            startGap = null
          }
        })
        return {
          fileName: `${a.id}_${DEMO_DATE}.csv`,
          sensorIds: [a.sensorId],
          rowCount: a.counts.length * 15,
          firstTimestamp: `${DEMO_DATE} 11:00`,
          lastTimestamp: `${DEMO_DATE} 20:14`,
          gaps,
        }
      }),
      {
        fileName: `keskustori-weather_${DEMO_DATE}.csv`,
        sensorIds: [STATION.tempSensorId, STATION.windSensorId],
        rowCount: TIMESTAMPS.length * 15 * 2,
        firstTimestamp: `${DEMO_DATE} 11:00`,
        lastTimestamp: `${DEMO_DATE} 20:14`,
        gaps: [{ sensorId: STATION.tempSensorId, from: '13:30', to: '13:45' }],
      },
    ],
  }
}

function series(): SeriesResponse {
  return {
    sourceLabel: 'Reality Twin CSV replay · demo export',
    slots: TIMESTAMPS.map((timestamp, index) => ({
      index,
      timestamp,
      bucketIso: `${DEMO_DATE}T${timestamp}:00+02:00`,
    })),
    areas: DEMO_AREAS.map((a) => ({
      id: a.id,
      name: a.name,
      mapSlot: a.mapSlot,
      counts: a.counts,
    })),
  }
}

export const mockApi = {
  timeline: () => delay(timeline()),
  series: () => delay(series()),
  dashboard: (index: number) => delay(evaluate(Math.max(0, Math.min(TIMESTAMPS.length - 1, index)), { alertState })),
  dashboardDefault: () => delay(evaluate(indexOf('16:15'), { alertState })),
  dashboardAt: (at: string) => delay(evaluate(indexOf(at), { alertState })),
  alertAction: (areaId: string, action: AlertAction, at: string) => {
    const key = `${at}|${areaId}`
    const cur = alertState.get(key) ?? { acknowledged: false, resolved: false }
    if (action === 'reset') alertState.delete(key)
    else alertState.set(key, action === 'acknowledge' ? { ...cur, acknowledged: true } : { acknowledged: true, resolved: true })
    return delay(evaluate(indexOf(at), { alertState }))
  },
  presets: () => delay({ presets: PRESETS }),
  simulate: (req: SimulateRequest) => delay(simulate(req), 120),
  sensors: () => delay(sensors()),
  reloadSensors: () => delay({ ok: true, reloaded: DEMO_AREAS.length + 1 }, 400),
}
