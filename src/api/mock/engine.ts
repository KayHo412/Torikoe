import type {
  AreaOverride,
  DashboardResponse,
  EvaluatedArea,
  MapSlot,
  OperationalAdvisory,
  OperationalAlert,
  WeatherOverride,
  WeatherSnapshot,
} from '../types'
import { DEMO_AREAS, DEMO_DATE, DEMO_WEATHER, STATION, TIMESTAMPS } from './dataset'

export const RULE_PERCENT = 25

export function windChill(t: number | null, v: number | null): number | null {
  if (t === null || v === null) return null
  if (t > 10 || v <= 1.3) return Math.round(t * 10) / 10
  const kmh = v * 3.6
  const wc = 13.12 + 0.6215 * t - 11.37 * kmh ** 0.16 + 0.3965 * t * kmh ** 0.16
  return Math.round(wc * 10) / 10
}

const p90 = new Map(
  DEMO_AREAS.map((a) => {
    const vals = a.counts.filter((c): c is number => c !== null).sort((x, y) => x - y)
    return [a.id, vals[Math.floor(vals.length * 0.9)] ?? 1]
  }),
)

const RECOMMENDATIONS: Record<MapSlot, string> = {
  'northwest-entrance': 'Send a steward to Northwest Entrance (Kauppakatu) and keep the stall 1–5 frontage clear.',
  'northeast-entrance': 'Open the secondary lane at Northeast Entrance (Vanha kirkko) and pause deliveries through the north gate.',
  'north-bike': 'Remind cyclists to dismount and check the cycle lane is clear of queues.',
  'south-bike': 'Remind cyclists on Hämeenkatu to slow down near the Nysse stop crossing.',
  'southeast-entrance': 'Monitor Southeast Entrance (Hämeenkatu / Teatteri) and guide visitors smoothly past the stage.',
  'southwest-entrance': 'Send a steward to Southwest Entrance (Raatihuone) and keep passage clear by Stall 24.',
  'center-plaza': 'Ask Donut Café staff to reorganise the queue along the stall row.',
  ambient: 'No action required.',
}

export type AlertState = Map<string, { acknowledged: boolean; resolved: boolean }>

export interface EvalOptions {
  areaOverrides?: Record<string, AreaOverride>
  weatherOverrides?: WeatherOverride
  alertState?: AlertState
  simulated?: boolean
}

export function indexOf(at: string) {
  const i = TIMESTAMPS.indexOf(at)
  return i === -1 ? TIMESTAMPS.indexOf('16:15') : i
}

export function evaluate(index: number, opts: EvalOptions = {}): DashboardResponse {
  const at = TIMESTAMPS[index]
  const start = Math.max(0, index - 4)
  const windowIdx = Array.from({ length: index - start + 1 }, (_, k) => start + k)
  const timestamps = windowIdx.map((i) => TIMESTAMPS[i])

  const areas: EvaluatedArea[] = DEMO_AREAS.map((a) => {
    const o = opts.areaOverrides?.[a.id]
    const raw = windowIdx.map((i) => a.counts[i])
    const last = raw.length - 1
    if (o?.multiplier && o.multiplier !== 1) {
      const m = o.multiplier
      if (raw[last] !== null) raw[last] = (raw[last] as number) * m
      if (last > 0 && raw[last - 1] !== null) raw[last - 1] = (raw[last - 1] as number) * (1 + (m - 1) * 0.5)
    }
    if (o?.deltaPeople) {
      if (raw[last] !== null) raw[last] = Math.max(0, (raw[last] as number) + o.deltaPeople)
      if (last > 0 && raw[last - 1] !== null) raw[last - 1] = Math.max(0, (raw[last - 1] as number) + o.deltaPeople * 0.5)
    }
    if (o?.forceOffline) raw[last] = null
    const readings = raw.map((r) => Math.round(r ?? 0))
    const offline = raw[last] === null
    const latest = readings[last]
    const previous = last > 0 ? readings[last - 1] : latest
    const changePercent = offline ? 0 : Math.round(((latest - previous) / Math.max(previous, 1)) * 100)
    const rising = !offline && changePercent >= RULE_PERCENT && latest >= 20
    const slope = latest - previous
    const in15 = Math.max(0, Math.round(latest + 0.6 * slope))
    const in30 = Math.max(0, Math.round(latest + 0.9 * slope))
    const projectedChangePercent = Math.round(((in15 - latest) / Math.max(latest, 1)) * 100)
    return {
      id: a.id,
      name: a.name,
      sensorId: a.sensorId,
      direction: a.direction,
      mapSlot: a.mapSlot,
      readings,
      latestCount: latest,
      previousCount: previous,
      changePercent,
      rising,
      offline,
      sampleCount: offline ? 0 : o?.forceOffline ? 0 : a.samples[index],
      projection: {
        in15Min: offline ? 0 : in15,
        in30Min: offline ? 0 : in30,
        projectedChangePercent: offline ? 0 : projectedChangePercent,
        willTriggerNextInterval: !offline && projectedChangePercent >= RULE_PERCENT && in15 >= 20,
        method: 'damped-linear-heuristic',
      },
    }
  })

  const alerts: OperationalAlert[] = []
  for (const a of areas) {
    const state = opts.alertState?.get(`${at}|${a.id}`) ?? { acknowledged: false, resolved: false }
    if (a.rising) {
      const high = a.changePercent >= 50 || a.latestCount > 1.4 * (p90.get(a.id) ?? 1)
      alerts.push({
        id: `${a.id}@${at}`,
        areaId: a.id,
        areaName: a.name,
        severity: high ? 'high' : 'medium',
        title: high ? `Sharp increase at ${a.name}` : `Pedestrian readings rising at ${a.name}`,
        recommendation: RECOMMENDATIONS[a.mapSlot],
        latestCount: a.latestCount,
        previousCount: a.previousCount,
        changePercent: a.changePercent,
        timestamp: at,
        ...state,
      })
    } else if (a.projection.willTriggerNextInterval) {
      alerts.push({
        id: `${a.id}@${at}`,
        areaId: a.id,
        areaName: a.name,
        severity: 'info',
        title: `Readings expected to rise at ${a.name}`,
        recommendation: 'No action yet — keep an eye on this corridor over the next 15 minutes.',
        latestCount: a.latestCount,
        previousCount: a.previousCount,
        changePercent: a.changePercent,
        timestamp: at,
        ...state,
      })
    }
  }

  const w = DEMO_WEATHER[index]
  const temperatureC = opts.weatherOverrides?.temperatureC ?? w.temperatureC
  const windSpeedMs = opts.weatherOverrides?.windSpeedMs ?? w.windSpeedMs
  const overridden = opts.weatherOverrides?.temperatureC !== undefined || opts.weatherOverrides?.windSpeedMs !== undefined
  const weather: WeatherSnapshot = {
    timestamp: at,
    ...STATION,
    temperatureC,
    windSpeedMs,
    windChillC: windChill(temperatureC, windSpeedMs),
    source: overridden ? 'sandbox-override' : temperatureC === null && windSpeedMs === null ? 'unavailable' : 'reality-twin-csv',
  }

  const advisories: OperationalAdvisory[] = []
  const wc = weather.windChillC
  if (wc !== null && wc <= -18) {
    advisories.push({
      id: `cold@${at}`,
      category: 'weather-cold',
      severity: wc <= -27 ? 'high' : 'medium',
      title: wc <= -27 ? 'Severe cold exposure' : 'Cold exposure advisory',
      reason: `Wind chill is ${wc.toFixed(1)} °C. Visitors queuing outdoors cool down quickly.`,
      recommendation:
        wc <= -27
          ? 'Open warming points in the Glögi restaurant, shorten staff outdoor shifts to 30 min and announce warm shelter.'
          : 'Remind staff about warm breaks and keep the Glögi restaurant warming area open.',
    })
  }
  if (windSpeedMs !== null && windSpeedMs >= 10) {
    advisories.push({
      id: `wind@${at}`,
      category: 'weather-wind',
      severity: windSpeedMs >= 15 ? 'high' : 'medium',
      title: windSpeedMs >= 15 ? 'Strong wind — secure structures' : 'Wind advisory',
      reason: `Wind speed is ${windSpeedMs.toFixed(1)} m/s. Stall canopies, signage and the stage rigging are exposed.`,
      recommendation:
        windSpeedMs >= 15
          ? 'Lower canopies, secure loose signage and pause stage programme until wind eases.'
          : 'Check canopy anchoring on the open east side and secure loose signage.',
    })
  }
  const highAlert = alerts.find((x) => x.severity === 'high' && !x.resolved)
  if (highAlert && advisories.some((a) => a.category === 'weather-cold' || a.category === 'weather-wind')) {
    advisories.push({
      id: `combined@${at}`,
      category: 'combined-weather-surge',
      severity: 'high',
      title: 'Surge during harsh weather',
      reason: `${highAlert.areaName} is rising sharply while weather conditions are demanding — visitors bunch under shelter and queues slow down.`,
      recommendation: 'Prioritise stewarding at sheltered pinch points and open extra queue space inside the restaurant area.',
      areaId: highAlert.areaId,
    })
  }
  for (const a of areas) {
    if (a.offline) {
      advisories.push({
        id: `health-${a.id}@${at}`,
        category: 'sensor-health',
        severity: 'medium',
        title: `${a.sensorId ?? a.name} not reporting`,
        reason: `No readings received from ${a.name} in the last 15 minutes. Flow on this corridor is unknown.`,
        recommendation: 'Treat the corridor as unmonitored and ask the nearest steward for a visual check.',
        areaId: a.id,
      })
    } else if (a.sampleCount < 12) {
      advisories.push({
        id: `health-${a.id}@${at}`,
        category: 'sensor-health',
        severity: 'info',
        title: `Partial data from ${a.sensorId ?? a.name}`,
        reason: `Only ${a.sampleCount} of 15 one-minute samples were received; this reading may be low.`,
        recommendation: 'No action needed unless the gap persists for several intervals.',
        areaId: a.id,
      })
    }
  }

  return {
    sourceLabel: opts.simulated ? 'Sandbox · simulated scenario' : 'Reality Twin CSV replay · demo export',
    isSimulated: !!opts.simulated,
    rule: `Alert when a corridor's 15-minute reading rises ≥ ${RULE_PERCENT}% versus the previous interval (min. 20 readings).`,
    rulePercent: RULE_PERCENT,
    timestamps,
    areas,
    latestTotal: areas.filter((a) => a.mapSlot !== 'ambient').reduce((s, a) => s + a.latestCount, 0),
    alerts,
    advisories,
    weather,
    replay: {
      currentTimestamp: at,
      currentIndex: index,
      totalSlots: TIMESTAMPS.length,
      hasPrevious: index > 0,
      hasNext: index < TIMESTAMPS.length - 1,
      availableTimestamps: TIMESTAMPS,
    },
    generatedAt: `${DEMO_DATE}T${at}:00+02:00`,
  }
}
