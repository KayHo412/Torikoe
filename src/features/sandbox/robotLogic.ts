import type { EvaluatedArea, OperationalAlert, WeatherSnapshot } from '../../api/types'
import type { RobotDecision } from '../../components/map/KeskustoriMap'
import {
  DEFAULT_ROBOT_TARGET,
  findRobotPath,
  isEntranceZone,
  type EntranceZone,
  type PathResult,
  type RobotTarget,
} from './robotGraph'

export type StepStatus = 'clear' | 'busy' | 'offline'

export interface RobotPlan {
  decision: RobotDecision
  reason: string
  via: string
  target: RobotTarget
  path: PathResult
  trigger?: string
}

const ZONE_LABELS: Record<EntranceZone, string> = {
  'northwest-entrance': 'Northwest Entrance',
  'northeast-entrance': 'Northeast Entrance',
  'southeast-entrance': 'Southeast Entrance',
  'southwest-entrance': 'Southwest Entrance',
}

export function planRobot(
  areas: EvaluatedArea[],
  alerts: OperationalAlert[],
  weather: WeatherSnapshot | null,
  target: RobotTarget = DEFAULT_ROBOT_TARGET,
): RobotPlan {
  const blockedZones = new Set<EntranceZone>()
  const offlineZones = new Set<EntranceZone>()

  for (const a of areas) {
    if (!isEntranceZone(a.mapSlot)) continue
    if (a.offline) {
      blockedZones.add(a.mapSlot)
      offlineZones.add(a.mapSlot)
      continue
    }
    const hasAlert = alerts.some((al) => al.areaId === a.id && !al.resolved && al.severity !== 'info')
    if (a.rising || hasAlert || a.latestCount >= 130) {
      blockedZones.add(a.mapSlot)
    }
  }

  const path = findRobotPath(target, blockedZones)

  const wind = weather?.windSpeedMs ?? null
  const wc = weather?.windChillC ?? null
  if ((wind !== null && wind > 15) || (wc !== null && wc < -25)) {
    return {
      decision: 'HOLD',
      via: 'hold-point-huoltoalue',
      target,
      path: { ...path, activePathD: null, blocked: true },
      trigger: wind !== null && wind > 15 ? `wind ${wind.toFixed(1)} m/s` : `wind chill ${wc?.toFixed(1)} °C`,
      reason:
        wind !== null && wind > 15
          ? `Wind of ${wind.toFixed(1)} m/s exceeds the unit's 15 m/s operating limit. Waiting at Service Area.`
          : `Wind chill of ${wc?.toFixed(1)} °C is below the unit's −25 °C battery limit. Waiting at Service Area.`,
    }
  }

  if (path.blocked || !path.activePathD) {
    const names = path.blockingZones.map((z) => ZONE_LABELS[z]).join(', ')
    const isOfflineTarget = target.zone && offlineZones.has(target.zone)
    return {
      decision: 'HOLD',
      via: 'hold-point-huoltoalue',
      target,
      path,
      trigger: isOfflineTarget ? `${target.label} sensor offline` : `${names || target.label} blocked`,
      reason: isOfflineTarget
        ? `${target.label} is offline, so conditions cannot be verified. Holding at Service Area until signal returns.`
        : `Target (${target.label}) or all routes to it are blocked by high crowd activity${names ? ` (${names})` : ''}. Waiting at Service Area.`,
    }
  }

  if (path.rerouted) {
    const avoided = path.blockingZones.map((z) => ZONE_LABELS[z]).join(' & ')
    return {
      decision: 'REROUTE',
      via: `detour-to-${target.nodeId}`,
      target,
      path,
      trigger: `avoiding ${avoided || 'crowded zone'}`,
      reason: `${avoided || 'The shortest aisle'} is busy/unverified. Detouring ~${path.distanceM} m along clear open aisles to reach ${target.label}.`,
    }
  }

  return {
    decision: 'MOVE',
    via: `direct-to-${target.nodeId}`,
    target,
    path,
    reason: `Clear direct aisle route (~${path.distanceM} m) from Service Area to ${target.label}.`,
  }
}
