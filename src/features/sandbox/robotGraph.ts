// 2D walkable aisle graph matching the redrawn 2026 Tampereen Joulutori layout.
// Every node and edge follows open walking corridors around all 57 stalls and landmarks.
import type { MapSlot } from '../../api/types'

export type EntranceZone =
  | 'northwest-entrance'
  | 'northeast-entrance'
  | 'southeast-entrance'
  | 'southwest-entrance'

export interface AisleNode {
  id: string
  x: number
  y: number
  label: string
  zone?: EntranceZone
}

export interface AisleEdge {
  from: string
  to: string
  zone?: EntranceZone
}

export interface RobotTarget {
  x: number
  y: number
  nodeId: string
  label: string
  zone?: EntranceZone
  isCustom: boolean
}

export interface PathResult {
  /** Shortest unobstructed SVG path ignoring crowd blocks (for dotted reference when rerouted). */
  idealPathD: string | null
  /** Active safe SVG path avoiding blockedZones (null if no safe route exists). */
  activePathD: string | null
  /** True when active path had to detour around a crowded/offline zone. */
  rerouted: boolean
  /** True when target is inside a blocked zone or no safe path exists. */
  blocked: boolean
  /** Zones crossed by the ideal shortest path that caused a detour or block. */
  blockingZones: EntranceZone[]
  /** Approximate walking distance in meters (1 SVG unit ≈ 0.08 m across Keskustori). */
  distanceM: number
  /** Ordered SVG coordinates of the active path (for animation / inspection). */
  points: Array<[number, number]>
}

export const START_NODE_ID = 'huolto'

export const AISLE_NODES: AisleNode[] = [
  // Service area & East service lane
  { id: 'huolto', x: 1425, y: 496, label: 'Service Area (Huoltoalue)' },
  { id: 'ne-east', x: 1344, y: 496, label: 'East service lane' },
  { id: 'ne-gate', x: 1196, y: 496, label: 'Northeast Entrance', zone: 'northeast-entrance' },
  { id: 'ne-aisle', x: 1136, y: 558, label: 'Northeast aisle', zone: 'northeast-entrance' },
  { id: 'east-mid', x: 1344, y: 710, label: 'Glögi west lane' },
  { id: 'east-south', x: 1344, y: 920, label: 'South of Glögi' },
  { id: 'glogi-terrace', x: 1495, y: 848, label: 'Glögi Terrace' },
  { id: 'se-plaza', x: 1326, y: 1072, label: 'Near Stall 40 & Stage', zone: 'southeast-entrance' },
  { id: 'se-stage', x: 1520, y: 1086, label: 'Near Stage', zone: 'southeast-entrance' },
  { id: 'se-gate', x: 1706, y: 1114, label: 'Southeast Entrance', zone: 'southeast-entrance' },
  { id: 'se-carousel', x: 1690, y: 996, label: 'Near Carousel 61', zone: 'southeast-entrance' },

  // Central promenade (south of Donut Café 57)
  { id: 'plaza-east', x: 955, y: 622, label: 'East Central Plaza' },
  { id: 'plaza-mid', x: 805, y: 640, label: 'Near Donut Café 57' },
  { id: 'plaza-west', x: 648, y: 616, label: 'West Central Plaza' },

  // NW Kauppakatu avenue
  { id: 'nw-inner', x: 585, y: 502, label: 'Kauppakatu inner aisle', zone: 'northwest-entrance' },
  { id: 'nw-mid', x: 468, y: 422, label: 'Kauppakatu avenue', zone: 'northwest-entrance' },
  { id: 'nw-gate', x: 336, y: 340, label: 'Northwest Entrance', zone: 'northwest-entrance' },
  { id: 'nw-outer', x: 218, y: 314, label: 'NW perimeter corner' },

  // West perimeter & Fountain courtyard
  { id: 'west-top', x: 180, y: 446, label: 'West perimeter (North)' },
  { id: 'west-mid', x: 180, y: 685, label: 'West perimeter (Fountain)' },
  { id: 'west-tree', x: 180, y: 880, label: 'Near Christmas Tree' },
  { id: 'sw-corner', x: 180, y: 1138, label: 'SW corner promenade' },
  { id: 'sw-gate', x: 292, y: 958, label: 'Southwest Entrance', zone: 'southwest-entrance' },
  { id: 'fountain-south', x: 422, y: 854, label: 'Fountain Courtyard', zone: 'southwest-entrance' },
  { id: 'fountain-east', x: 528, y: 692, label: 'East of Fountain' },

  // Interior north-south spine aisles
  { id: 'spine-w-top', x: 776, y: 745, label: 'Central-West aisle' },
  { id: 'spine-w-mid', x: 776, y: 922, label: 'Mid market aisle' },
  { id: 'spine-w-bot', x: 718, y: 1034, label: 'Near Stall 29 & 30' },
  { id: 'spine-e-top', x: 952, y: 748, label: 'Central-East aisle' },
  { id: 'spine-e-bot', x: 980, y: 888, label: 'Near East Craft Ring' },

  // Southern Hämeenkatu promenade
  { id: 'south-west', x: 420, y: 1138, label: 'South promenade (West)' },
  { id: 'south-mid-w', x: 690, y: 1138, label: 'South promenade (Stall 29)' },
  { id: 'south-sauna', x: 950, y: 1138, label: 'Near Aito Sauna 59' },
  { id: 'south-east', x: 1215, y: 1138, label: 'South promenade (East)' },
]

const NODE_BY_ID = new Map(AISLE_NODES.map((n) => [n.id, n]))

export const AISLE_EDGES: AisleEdge[] = [
  // East service lane & SE plaza
  { from: 'huolto', to: 'ne-east' },
  { from: 'ne-east', to: 'ne-gate', zone: 'northeast-entrance' },
  { from: 'ne-gate', to: 'ne-aisle', zone: 'northeast-entrance' },
  { from: 'ne-aisle', to: 'plaza-east', zone: 'northeast-entrance' },
  { from: 'ne-east', to: 'east-mid' },
  { from: 'east-mid', to: 'east-south' },
  { from: 'east-south', to: 'glogi-terrace' },
  { from: 'glogi-terrace', to: 'se-carousel', zone: 'southeast-entrance' },
  { from: 'east-south', to: 'se-plaza', zone: 'southeast-entrance' },
  { from: 'se-plaza', to: 'se-stage', zone: 'southeast-entrance' },
  { from: 'se-stage', to: 'se-gate', zone: 'southeast-entrance' },
  { from: 'se-stage', to: 'se-carousel', zone: 'southeast-entrance' },
  { from: 'se-carousel', to: 'se-gate', zone: 'southeast-entrance' },

  // Central plaza
  { from: 'plaza-east', to: 'plaza-mid' },
  { from: 'plaza-mid', to: 'plaza-west' },

  // NW Kauppakatu avenue
  { from: 'plaza-west', to: 'nw-inner', zone: 'northwest-entrance' },
  { from: 'nw-inner', to: 'nw-mid', zone: 'northwest-entrance' },
  { from: 'nw-mid', to: 'nw-gate', zone: 'northwest-entrance' },
  { from: 'nw-gate', to: 'nw-outer', zone: 'northwest-entrance' },

  // West perimeter & Fountain courtyard
  { from: 'nw-outer', to: 'west-top' },
  { from: 'west-top', to: 'west-mid' },
  { from: 'west-mid', to: 'west-tree' },
  { from: 'west-tree', to: 'sw-corner' },
  { from: 'west-tree', to: 'sw-gate', zone: 'southwest-entrance' },
  { from: 'sw-corner', to: 'sw-gate', zone: 'southwest-entrance' },
  { from: 'sw-gate', to: 'fountain-south', zone: 'southwest-entrance' },
  { from: 'fountain-south', to: 'fountain-east' },
  { from: 'fountain-east', to: 'plaza-west' },

  // Interior north-south aisles
  { from: 'plaza-mid', to: 'spine-w-top' },
  { from: 'spine-w-top', to: 'spine-w-mid' },
  { from: 'spine-w-mid', to: 'spine-w-bot' },
  { from: 'spine-w-bot', to: 'south-mid-w' },
  { from: 'plaza-east', to: 'spine-e-top' },
  { from: 'spine-e-top', to: 'spine-e-bot' },

  // Southern Hämeenkatu promenade
  { from: 'sw-corner', to: 'south-west' },
  { from: 'south-west', to: 'south-mid-w' },
  { from: 'south-mid-w', to: 'south-sauna' },
  { from: 'south-sauna', to: 'south-east' },
  { from: 'south-east', to: 'se-plaza' },
]

// Build adjacency map
interface Adj {
  to: string
  dist: number
  zone?: EntranceZone
}
const ADJ = new Map<string, Adj[]>()
for (const n of AISLE_NODES) ADJ.set(n.id, [])
for (const e of AISLE_EDGES) {
  const a = NODE_BY_ID.get(e.from)
  const b = NODE_BY_ID.get(e.to)
  if (!a || !b) continue
  const dist = Math.hypot(b.x - a.x, b.y - a.y)
  ADJ.get(e.from)!.push({ to: e.to, dist, zone: e.zone })
  ADJ.get(e.to)!.push({ to: e.from, dist, zone: e.zone })
}

export const DEFAULT_ROBOT_TARGET: RobotTarget = {
  x: 180,
  y: 446,
  nodeId: 'west-top',
  label: 'West perimeter (North)',
  isCustom: false,
}

/** Snap any clicked SVG coordinate (x, y) to the nearest open walkable aisle node. */
export function snapToWalkableTarget(x: number, y: number): RobotTarget {
  let best = AISLE_NODES[0]
  let bestDist = Infinity
  for (const node of AISLE_NODES) {
    if (node.id === START_NODE_ID) continue
    const d = Math.hypot(node.x - x, node.y - y)
    if (d < bestDist) {
      best = node
      bestDist = d
    }
  }
  return {
    x: best.x,
    y: best.y,
    nodeId: best.id,
    label: best.label,
    zone: best.zone,
    isCustom: true,
  }
}

function runAStar(
  startId: string,
  goalId: string,
  blockedZones: Set<EntranceZone>,
): { nodeIds: string[]; dist: number; crossedZones: EntranceZone[] } | null {
  const goal = NODE_BY_ID.get(goalId)
  if (!goal) return null

  const open = new Set<string>([startId])
  const cameFrom = new Map<string, string>()
  const edgeZone = new Map<string, EntranceZone | undefined>()
  const gScore = new Map<string, number>([[startId, 0]])
  const fScore = new Map<string, number>([
    [startId, Math.hypot(goal.x - NODE_BY_ID.get(startId)!.x, goal.y - NODE_BY_ID.get(startId)!.y)],
  ])

  while (open.size > 0) {
    let current = ''
    let bestF = Infinity
    for (const id of open) {
      const f = fScore.get(id) ?? Infinity
      if (f < bestF) {
        bestF = f
        current = id
      }
    }
    if (!current) break
    if (current === goalId) {
      const nodeIds: string[] = [current]
      const crossed = new Set<EntranceZone>()
      let cur = current
      while (cameFrom.has(cur)) {
        const z = edgeZone.get(cur)
        if (z) crossed.add(z)
        cur = cameFrom.get(cur)!
        nodeIds.push(cur)
      }
      nodeIds.reverse()
      return {
        nodeIds,
        dist: gScore.get(goalId) ?? 0,
        crossedZones: Array.from(crossed),
      }
    }

    open.delete(current)
    const neighbors = ADJ.get(current) ?? []
    for (const edge of neighbors) {
      const nextNode = NODE_BY_ID.get(edge.to)!
      // Skip edges or intermediate nodes inside blocked zones
      if (edge.zone && blockedZones.has(edge.zone)) continue
      if (edge.to !== goalId && nextNode.zone && blockedZones.has(nextNode.zone)) continue

      const tentativeG = (gScore.get(current) ?? Infinity) + edge.dist
      if (tentativeG < (gScore.get(edge.to) ?? Infinity)) {
        cameFrom.set(edge.to, current)
        edgeZone.set(edge.to, edge.zone ?? nextNode.zone)
        gScore.set(edge.to, tentativeG)
        fScore.set(edge.to, tentativeG + Math.hypot(goal.x - nextNode.x, goal.y - nextNode.y))
        open.add(edge.to)
      }
    }
  }

  return null
}

function toPathD(nodeIds: string[]): { d: string; points: Array<[number, number]> } {
  const points = nodeIds
    .map((id) => NODE_BY_ID.get(id))
    .filter((n): n is AisleNode => Boolean(n))
    .map((n): [number, number] => [n.x, n.y])
  const d = points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x} ${y}`).join(' ')
  return { d, points }
}

export function isEntranceZone(slot: MapSlot): slot is EntranceZone {
  return (
    slot === 'northwest-entrance' ||
    slot === 'northeast-entrance' ||
    slot === 'southeast-entrance' ||
    slot === 'southwest-entrance'
  )
}

/**
 * Compute ideal shortest path and crowd-safe A* path from HUOLTOALUE to the pinned target.
 */
export function findRobotPath(target: RobotTarget, blockedZones: Set<EntranceZone>): PathResult {
  const ideal = runAStar(START_NODE_ID, target.nodeId, new Set())
  const idealD = ideal ? toPathD(ideal.nodeIds).d : null
  const idealBlocking = (ideal?.crossedZones ?? []).filter((z) => blockedZones.has(z))

  // If the destination itself sits inside a blocked/offline zone, hold
  if (target.zone && blockedZones.has(target.zone)) {
    return {
      idealPathD: idealD,
      activePathD: null,
      rerouted: false,
      blocked: true,
      blockingZones: [target.zone],
      distanceM: 0,
      points: [],
    }
  }

  const safe = runAStar(START_NODE_ID, target.nodeId, blockedZones)
  if (!safe) {
    return {
      idealPathD: idealD,
      activePathD: null,
      rerouted: false,
      blocked: true,
      blockingZones: idealBlocking.length ? idealBlocking : Array.from(blockedZones),
      distanceM: 0,
      points: [],
    }
  }

  const { d: activeD, points } = toPathD(safe.nodeIds)
  const rerouted = ideal !== null && activeD !== idealD

  return {
    idealPathD: idealD,
    activePathD: activeD,
    rerouted,
    blocked: false,
    blockingZones: idealBlocking,
    distanceM: Math.max(5, Math.round(safe.dist * 0.08)),
    points,
  }
}
