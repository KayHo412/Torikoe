import type { EvaluatedArea, OperationalAlert, WeatherSnapshot } from '../../api/types'
import { ROBOT } from '../../components/map/mapLayout'
import type { RobotDecision } from '../../components/map/KeskustoriMap'

export type StepStatus = 'clear' | 'busy' | 'offline'

export interface RobotPlan {
  decision: RobotDecision
  reason: string
  via: string
  steps: Array<{ area: EvaluatedArea; status: StepStatus; route: 'planned' | 'alternative' }>
  trigger?: string
}

export function planRobot(
  areas: EvaluatedArea[],
  baseline: EvaluatedArea[],
  alerts: OperationalAlert[],
  weather: WeatherSnapshot | null,
): RobotPlan {
  const status = (a: EvaluatedArea): StepStatus => {
    if (a.offline) return 'offline'
    const base = baseline.find((b) => b.id === a.id)?.latestCount ?? a.latestCount
    const alert = alerts.some((al) => al.areaId === a.id && !al.resolved && al.severity !== 'info')
    const heavy = a.projection.in15Min >= Math.max(40, base * 1.3)
    return alert || heavy ? 'busy' : 'clear'
  }
  const planned = areas.filter((a) => ROBOT.plannedCrosses.includes(a.mapSlot)).map((a) => ({ area: a, status: status(a), route: 'planned' as const }))
  const alt = areas.filter((a) => ROBOT.alternativeCrosses.includes(a.mapSlot)).map((a) => ({ area: a, status: status(a), route: 'alternative' as const }))
  const steps = [...planned, ...alt]

  const wind = weather?.windSpeedMs ?? null
  const wc = weather?.windChillC ?? null
  if ((wind !== null && wind > 15) || (wc !== null && wc < -25)) {
    return {
      decision: 'HOLD',
      via: 'hold-point-huoltoalue',
      steps,
      trigger: wind !== null && wind > 15 ? `wind ${wind.toFixed(1)} m/s` : `wind chill ${wc?.toFixed(1)} °C`,
      reason:
        wind !== null && wind > 15
          ? `Wind of ${wind.toFixed(1)} m/s exceeds the unit's 15 m/s operating limit. Wait in the service area until it eases.`
          : `Wind chill of ${wc?.toFixed(1)} °C is below the unit's −25 °C battery limit. Wait in the service area.`,
    }
  }
  const offline = planned.find((s) => s.status === 'offline')
  if (offline) {
    return {
      decision: 'HOLD',
      via: 'hold-point-huoltoalue',
      steps,
      trigger: `${offline.area.sensorId ?? offline.area.id} offline`,
      reason: `${offline.area.name} is not reporting, so conditions on the planned route can't be verified. Holding until data returns or a steward confirms.`,
    }
  }
  const busy = planned.find((s) => s.status === 'busy')
  if (busy) {
    const altClear = alt.length > 0 && alt.every((s) => s.status === 'clear')
    if (altClear) {
      return {
        decision: 'REROUTE',
        via: 'service-lane-south',
        steps,
        trigger: `${busy.area.id} projected ${busy.area.projection.in15Min}/15min`,
        reason: `${busy.area.name} is busy (projected ${busy.area.projection.in15Min} readings in 15 min). The southern service lane along Hämeenkatu is clear, so take the alternative route.`,
      }
    }
    return {
      decision: 'HOLD',
      via: 'hold-point-huoltoalue',
      steps,
      trigger: `${busy.area.id} busy; alternative unavailable`,
      reason: `${busy.area.name} is busy and the alternative route is also busy or unmonitored. Wait at the designated hold point and re-evaluate in 15 minutes.`,
    }
  }
  return {
    decision: 'MOVE',
    via: 'planned-route-north',
    steps,
    reason: 'All corridors on the planned route are within normal range. Continue the cleaning round as scheduled.',
  }
}
