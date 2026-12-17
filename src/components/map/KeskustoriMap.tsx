import { useMemo, useState, type MouseEvent } from 'react'
import {
  Accessibility,
  AlertTriangle,
  Bot,
  Crosshair,
  ShieldCheck,
  SignalLow,
  ThermometerSnowflake,
  Users,
  WifiOff,
  Wind,
  X,
} from 'lucide-react'
import type { EvaluatedArea, OperationalAlert, WeatherSnapshot } from '../../api/types'
import { fmt, pct } from '../../lib/format'
import { deriveEntranceConditions, type ConditionIconKey, type ConditionTone } from './entranceConditions'
import { ENTRANCES, ROBOT, SLOTS, SQUARE_PATH, STALLS, VIEWBOX, toPct, type SlotGeometry } from './mapLayout'

function ConditionIcon({ icon, size = 10 }: { icon: ConditionIconKey; size?: number }) {
  switch (icon) {
    case 'wheelchair':
      return <Accessibility size={size} strokeWidth={2} className="shrink-0" />
    case 'slippery':
      return <AlertTriangle size={size} strokeWidth={2} className="shrink-0" />
    case 'cold':
      return <ThermometerSnowflake size={size} strokeWidth={2} className="shrink-0" />
    case 'wind':
      return <Wind size={size} strokeWidth={2} className="shrink-0" />
    case 'crowd':
      return <Users size={size} strokeWidth={2} className="shrink-0" />
    case 'calm':
      return <ShieldCheck size={size} strokeWidth={2} className="shrink-0" />
    case 'offline':
      return <WifiOff size={size} strokeWidth={2} className="shrink-0" />
    case 'signal':
      return <SignalLow size={size} strokeWidth={2} className="shrink-0" />
  }
}

const TONE_CLASS: Record<ConditionTone, string> = {
  good: 'border-forest-600/25 bg-forest-50 text-forest-700',
  warn: 'border-warn/35 bg-warn-soft text-warn-ink',
  danger: 'border-danger/35 bg-danger-soft text-danger',
  cool: 'border-sim/30 bg-sim-soft text-sim-ink',
}

export type RobotDecision = 'HOLD' | 'MOVE' | 'REROUTE'

export interface MapRobotOverlay {
  decision: RobotDecision
  idealPathD: string | null
  activePathD: string | null
  rerouted: boolean
  target: {
    x: number
    y: number
    label: string
    isCustom: boolean
  }
}

interface Props {
  areas: EvaluatedArea[]
  alerts?: OperationalAlert[]
  weather?: WeatherSnapshot | null
  focusedAreaId?: string | null
  onFocusArea?: (id: string | null) => void
  openAreaIds?: string[]
  onToggleArea?: (id: string) => void
  mode?: 'real' | 'simulated'
  baselineAreas?: EvaluatedArea[]
  maxRef?: Record<string, number>
  robot?: MapRobotOverlay
  pinMode?: boolean
  onMapClick?: (svgX: number, svgY: number) => void
}

function level(a: EvaluatedArea, ref?: number) {
  const r = ref ?? Math.max(40, ...a.readings) * 1.15
  return Math.max(0, Math.min(1, a.latestCount / Math.max(r, 1)))
}

function isHarshWeather(weather?: WeatherSnapshot | null) {
  if (!weather || weather.source === 'unavailable') return false
  const chill = weather.windChillC ?? weather.temperatureC
  const wind = weather.windSpeedMs
  return (chill !== null && chill <= -10) || (wind !== null && wind >= 8)
}

function activeAlertSeverity(
  a: EvaluatedArea,
  weather: WeatherSnapshot | null | undefined,
): 'high' | 'medium' | null {
  if (a.offline || !a.rising) return null
  if (a.changePercent >= 75 || isHarshWeather(weather)) return 'high'
  return 'medium'
}

function corridorColor(
  a: EvaluatedArea,
  weather: WeatherSnapshot | null | undefined,
  l: number,
) {
  if (a.offline) return '#b8c4d0'
  const sev = activeAlertSeverity(a, weather)
  if (sev === 'high') return '#b33228'
  if (sev === 'medium') return '#d4941a'
  return l < 0.45 ? '#86b69d' : '#2d7558'
}

function isForward(geo: SlotGeometry, dir?: string) {
  if (!dir) return true
  const d = dir.toLowerCase()
  if (geo.forward.some((k) => d.includes(k))) return true
  return !['north', 'south', 'east', 'west', 'in', 'out'].some((k) => d.includes(k))
}

const twoWay = (dir?: string) => !!dir && /both|bi|two/i.test(dir)

export default function KeskustoriMap({
  areas,
  alerts = [],
  weather,
  focusedAreaId,
  onFocusArea,
  openAreaIds,
  onToggleArea,
  mode = 'real',
  baselineAreas,
  maxRef,
  robot,
  pinMode = false,
  onMapClick,
}: Props) {
  const [hover, setHover] = useState<string | null>(null)
  const [dismissedHover, setDismissedHover] = useState<string | null>(null)
  const [internalOpen, setInternalOpen] = useState<string[]>([])
  const openSet = useMemo(() => new Set(openAreaIds ?? internalOpen), [openAreaIds, internalOpen])
  const corridors = useMemo(() => areas.filter((a) => a.mapSlot !== 'ambient'), [areas])
  const slotIndex = useMemo(() => {
    const seen: Record<string, number> = {}
    return Object.fromEntries(corridors.map((a) => [a.id, (seen[a.mapSlot] = (seen[a.mapSlot] ?? -1) + 1)]))
  }, [corridors])
  const alertByArea = useMemo(() => {
    const m: Record<string, OperationalAlert> = {}
    for (const al of alerts) if (!al.resolved && (!m[al.areaId] || rank(al) < rank(m[al.areaId]))) m[al.areaId] = al
    return m
  }, [alerts])
  const monitoredSlots = new Set(corridors.map((a) => a.mapSlot))
  const active = hover ?? focusedAreaId ?? null
  const sim = mode === 'simulated'

  function toggleBox(id: string) {
    const willOpen = !openSet.has(id)
    if (onToggleArea) {
      onToggleArea(id)
    } else {
      setInternalOpen((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]))
    }
    setDismissedHover(willOpen ? null : id)
    onFocusArea?.(willOpen ? id : focusedAreaId === id ? null : focusedAreaId ?? null)
  }

  function handleSvgClick(e: MouseEvent<SVGSVGElement>) {
    if (!pinMode || !onMapClick) return
    const rect = e.currentTarget.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const svgX = VIEWBOX.x + ((e.clientX - rect.left) / rect.width) * VIEWBOX.w
    const svgY = VIEWBOX.y + ((e.clientY - rect.top) / rect.height) * VIEWBOX.h
    onMapClick(svgX, svgY)
  }

  return (
    <div className="overflow-hidden">
      <div className="relative w-full select-none overflow-hidden" style={{ aspectRatio: `${VIEWBOX.w} / ${VIEWBOX.h}` }}>
      <svg
        viewBox={`${VIEWBOX.x} ${VIEWBOX.y} ${VIEWBOX.w} ${VIEWBOX.h}`}
        className={`absolute inset-0 h-full w-full ${pinMode ? 'cursor-crosshair' : ''}`}
        onClick={handleSvgClick}
        role="img"
        aria-label="Schematic top-down view of Keskustori with monitored pedestrian corridors"
      >
        <defs>
          <pattern id="grid" width="85" height="85" patternUnits="userSpaceOnUse">
            <path d="M85 0 L0 0 0 85" fill="none" stroke={sim ? '#dfe2ee' : '#ebe6db'} strokeWidth="1.5" />
          </pattern>
          <pattern id="hatch" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="14" stroke="#c9c4b8" strokeWidth="4" />
          </pattern>
          <clipPath id="square-clip">
            <path d={SQUARE_PATH} />
          </clipPath>
          <marker id="chev" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="3.2" markerHeight="3.2" orient="auto-start-reverse">
            <path d="M1 1 L8 5 L1 9" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </marker>
          {Object.entries(SLOTS).map(([slot, geo]) => geo.flowFade && (
            <linearGradient
              key={slot}
              id={`flow-fade-${slot}`}
              gradientUnits="userSpaceOnUse"
              x1={geo.flowFade.from[0]}
              y1={geo.flowFade.from[1]}
              x2={geo.flowFade.to[0]}
              y2={geo.flowFade.to[1]}
            >
              <stop offset="0%" stopColor="#fff" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#fff" stopOpacity="0.05" />
            </linearGradient>
          ))}
          <filter id="soft" x="-10%" y="-10%" width="120%" height="120%">
            <feDropShadow dx="0" dy="3" stdDeviation="4" floodOpacity="0.08" />
          </filter>
        </defs>

        {/* Surrounding streets, walkways & tram */}
        <g fill="none" strokeLinecap="butt">
          {/* Teatteri edge (E) */}
          <path d="M1872 390 L1872 1295" stroke="#e7e3da" strokeWidth="46" />
          {/* Hämeenkatu: sidewalk + carriageway with tram */}
          <rect x="40" y="1156" width="1870" height="48" fill="#f1eee7" />
          <rect x="40" y="1204" width="1870" height="62" fill="#e7e3da" />
          <path d="M40 1223 L1910 1223 M40 1247 L1910 1247" stroke="#b9b2a3" strokeWidth="2.5" />
          <path d="M40 1223 L1910 1223 M40 1247 L1910 1247" stroke="#b9b2a3" strokeWidth="7" strokeDasharray="2 14" />
        </g>
        <g>
          {/* 4 Nysse stop bays along Hämeenkatu (matching official 2026 map) */}
          {[320, 795, 1185, 1345].map((x) => (
            <rect key={x} x={x} y="1166" width="76" height="22" rx="4" fill="#fff" stroke="#d5cfc2" strokeWidth="1.5" />
          ))}
          <rect x="760" y="1256" width="150" height="10" rx="2" fill="#fff" stroke="#c9c4b8" strokeWidth="1.5" />
          <text x="835" y="1285" textAnchor="middle" fontSize="14" fontWeight="600" fill="#6b716d">
            Keskustori tram & bus stop
          </text>
          <text x="1420" y="1285" textAnchor="middle" fontSize="13" fontWeight="600" fill="#9a9f9b" letterSpacing="2">
            TRAM LINE · RATIKKA
          </text>
          <text x="1748" y="1285" textAnchor="middle" fontSize="13" fontWeight="600" fill="#6b716d">
            P-HÄMPPI
          </text>
        </g>

        {/* Square base fill */}
        <path d={SQUARE_PATH} fill={sim ? '#fafbfe' : '#fcfbf8'} filter="url(#soft)" />

        {/* Everything inside Keskustori is strictly clipped to SQUARE_PATH so zero boxes or lines overflow */}
        <g clipPath="url(#square-clip)">
          <rect x="60" y="240" width="1820" height="960" fill="url(#grid)" />

          {/* Official 4 green entrance gate brackets — mathematically centered on each entrance dot and 90° perpendicular to its corridor */}
          <g fill="none" stroke="#2d7558" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" opacity="0.45">
            {/* NW Kauppakatu gate (centered at 335.5, 339.5) */}
            <path d="M354.6 309.0 L316.4 370.0" />
            {/* NE Vanha kirkko gate (centered at 1178, 463.5) */}
            <path d="M1144.4 450.6 L1211.6 476.4" />
            {/* SW Raatihuone gate (centered at 275.1, 970.5) */}
            <path d="M256.0 940.0 L294.2 1001.0" />
            {/* SE Hämeenkatu / Teatteri gate (centered at 1706, 1115.3) */}
            <path d="M1718.8 1081.6 L1693.2 1149.0" />
          </g>

        {/* Operational zones & official 2026 landmarks */}
        <g>
          {/* Service Area · HUOLTOALUE + WC + STAFF */}
          <rect x="1365" y="452" width="420" height="88" rx="6" fill="#f3f1ec" stroke="#c9c4b8" strokeWidth="2" strokeDasharray="10 8" />
          <rect x="1485" y="458" width="72" height="28" rx="4" fill="#ebe5d7" stroke="#d9d0be" strokeWidth="1.5" />
          <text x="1521" y="472" textAnchor="middle" dominantBaseline="central" fontSize="12.5" fontWeight="600" fill="#7c6a4c">WC</text>
          <rect x="1572" y="458" width="88" height="28" rx="4" fill="#ebe5d7" stroke="#d9d0be" strokeWidth="1.5" />
          <text x="1616" y="472" textAnchor="middle" dominantBaseline="central" fontSize="12.5" fontWeight="600" fill="#7c6a4c">STAFF</text>
          <text x="1548" y="514" textAnchor="middle" dominantBaseline="central" className="fill-muted" fontSize="12.5" fontWeight="600" letterSpacing="1.6">
            HUOLTOALUE
          </text>

          {/* Glögi restaurant · 58 (stepped L-shape + terrace + 2 hexagonal huts) */}
          <path
            d="M1365 552 L1716 552 L1716 720 L1554 720 L1554 790 L1436 790 L1436 726 L1365 726 Z"
            fill="#f2ebdd"
            stroke="#dfd3bc"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <rect x="1442" y="732" width="106" height="50" rx="4" fill="#e9dcc3" stroke="#d9c9aa" strokeWidth="1.5" />
          <text x="1495" y="757" textAnchor="middle" dominantBaseline="central" fontSize="12" fontWeight="600" fill="#7c6a4c" letterSpacing="1">
            TERRACE
          </text>
          {/* Two hexagonal outdoor huts */}
          {[1590, 1656].map((cx) => (
            <polygon
              key={cx}
              points={`${cx},${738} ${cx + 22},${751} ${cx + 22},${777} ${cx},${790} ${cx - 22},${777} ${cx - 22},${751}`}
              fill="#fff"
              stroke="#c9bda6"
              strokeWidth="2"
            />
          ))}
          <text x="1540" y="630" textAnchor="middle" dominantBaseline="central" fontSize="19" fontWeight="600" fill="#7c6a4c">
            Glögi restaurant
          </text>
          <text x="1540" y="658" textAnchor="middle" dominantBaseline="central" fontSize="14" fill="#9a8a6d">
            58 · Glögiravintola
          </text>

          {/* Donut café · 57 (clean rotated rectangle aligned after Stall 4) */}
          <g transform="rotate(15 808 524)">
            <rect x="692" y="472" width="232" height="104" rx="8" fill="#f2ebdd" stroke="#dfd3bc" strokeWidth="2" />
            <text x="808" y="514" textAnchor="middle" dominantBaseline="central" fontSize="17" fontWeight="600" fill="#7c6a4c">
              Donut Café · 57
            </text>
            <text x="808" y="538" textAnchor="middle" dominantBaseline="central" fontSize="12.5" fill="#9a8a6d">
              Munkkikahvila
            </text>
          </g>

          {/* NW Staff & Info (+) huts parallel to Stalls 2–4 */}
          <g transform="rotate(32 532 308)">
            <rect x="488" y="290" width="88" height="36" rx="4" fill="#ebe5d7" stroke="#d9d0be" strokeWidth="1.5" />
            <text x="532" y="308" textAnchor="middle" dominantBaseline="central" fontSize="13" fontWeight="600" fill="#7c6a4c">STAFF</text>
          </g>
          <g transform="rotate(32 624 366)">
            <rect x="572" y="348" width="104" height="36" rx="4" fill="#e5efe9" stroke="#bfd6c8" strokeWidth="1.5" />
            <text x="624" y="366" textAnchor="middle" dominantBaseline="central" fontSize="13.5" fontWeight="700" fill="#1f5a43">INFO +</text>
          </g>

          {/* Fountain (west courtyard concentric ice-blue ring) */}
          <circle cx="418" cy="724" r="74" fill="#dcebf1" stroke="#b9d6e2" strokeWidth="5" />
          <circle cx="418" cy="724" r="56" fill="#e7f2f6" stroke="#c7dfea" strokeWidth="2" />

          {/* Christmas tree */}
          <path
            d="M252 838 L262 860 L286 862 L268 878 L274 902 L252 889 L230 902 L236 878 L218 862 L242 860 Z"
            fill="#2d7558"
            opacity="0.88"
          />

          {/* Aito Sauna · 59 (3 crisp dark structures matching official 2026 map) */}
          <text x="940" y="978" textAnchor="middle" dominantBaseline="central" fontSize="14.5" fontWeight="700" fill="#525855">
            59
          </text>
          <text x="940" y="996" textAnchor="middle" dominantBaseline="central" fontSize="10.5" fontWeight="600" letterSpacing="0.8" fill="#6b716d">
            AITO SAUNA
          </text>
          <rect x="888" y="1014" width="96" height="32" rx="3" fill="#2c3330" />
          <text x="936" y="1030" textAnchor="middle" dominantBaseline="central" fontSize="11" fontWeight="600" letterSpacing="0.5" fill="#ffffff">
            PUKUHUONE
          </text>
          <rect x="888" y="1062" width="96" height="32" rx="3" fill="#2c3330" />
          <text x="936" y="1078" textAnchor="middle" dominantBaseline="central" fontSize="11" fontWeight="600" letterSpacing="0.5" fill="#ffffff">
            PUKUHUONE
          </text>
          <rect x="992" y="1062" width="66" height="32" rx="3" fill="#2c3330" />
          <text x="1025" y="1078" textAnchor="middle" dominantBaseline="central" fontSize="11" fontWeight="600" letterSpacing="0.5" fill="#ffffff">
            SAUNA
          </text>

          {/* Southeast entertainment plaza: Red pavilion, Stage, Blue circle, Carousel · 61 */}
          <circle cx="1396" cy="1008" r="32" fill="#e8d0cc" stroke="#dbb8b2" strokeWidth="1.5" />
          <g transform="rotate(-22 1514 1006)">
            <rect x="1472" y="976" width="84" height="60" rx="5" fill="#efe4cf" stroke="#dccba9" strokeWidth="1.8" />
            <text x="1514" y="1006" textAnchor="middle" dominantBaseline="central" fontSize="15" fontWeight="600" fill="#7c6a4c">
              Stage
            </text>
          </g>
          <circle cx="1636" cy="958" r="44" fill="#dcebf1" stroke="#c3dce7" strokeWidth="2" />
          <circle cx="1636" cy="958" r="15" fill="#fcfbf8" />

          {/* Carousel · 61 with subtle radial spokes */}
          <g>
            <circle cx="1736" cy="892" r="46" fill="#f1e5cf" stroke="#dcc8a3" strokeWidth="2.5" />
            {[0, 45, 90, 135].map((deg) => (
              <line
                key={deg}
                x1="1736"
                y1="848"
                x2="1736"
                y2="936"
                stroke="#e3d3b4"
                strokeWidth="1.5"
                transform={`rotate(${deg} 1736 892)`}
              />
            ))}
            <circle cx="1736" cy="892" r="16" fill="#f1e5cf" />
            <text x="1736" y="892" textAnchor="middle" dominantBaseline="central" fontSize="14" fontWeight="600" fill="#7c6a4c">
              61
            </text>
          </g>

          {/* Small kiosk near Northeast entrance (matches official map, clear of robot path) */}
          <rect x="1232" y="454" width="36" height="24" rx="3" fill="#eee7d8" stroke="#dcd2be" strokeWidth="1.5" transform="rotate(24 1250 466)" />
        </g>

        {/* Stalls (57 numbered wooden huts with mathematically centered upright numbers) */}
        <g>
          {STALLS.map(([n, cx, cy, r, w = 64, h = 36]) => (
            <g key={n} transform={`rotate(${r} ${cx} ${cy})`}>
              <rect
                x={cx - w / 2}
                y={cy - h / 2}
                width={w}
                height={h}
                rx="5"
                fill={sim ? '#ebedf3' : '#efe9dd'}
                stroke={sim ? '#d5d9e6' : '#ddd2be'}
                strokeWidth="1.5"
              />
              <text
                x={cx}
                y={cy}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="13.5"
                fill="#8e8574"
                fontWeight="600"
                transform={`rotate(${-r} ${cx} ${cy})`}
              >
                {n}
              </text>
            </g>
          ))}
        </g>

        {/* Unmonitored entrances */}
        {ENTRANCES.filter((e) => !e.slot || !monitoredSlots.has(e.slot)).map((e) => (
          <g key={e.id}>
            <circle cx={e.x} cy={e.y} r="16" fill="#fff" stroke="#c9c4b8" strokeWidth="2.5" strokeDasharray="5 4" />
            <text x={e.x + e.labelDx} y={e.y + e.labelDy} textAnchor="middle" fontSize="14" fill="#9a9f9b" fontWeight="500">
              {e.label} · not monitored
            </text>
          </g>
        ))}

        {/* Robot dynamic A* routes & corridors */}
        <g>
          {robot && (
            <g fill="none" strokeLinecap="round" strokeLinejoin="round">
              {robot.idealPathD && (robot.rerouted || robot.decision === 'HOLD') && (
                <path
                  d={robot.idealPathD}
                  stroke={robot.decision === 'HOLD' ? '#b77911' : '#344675'}
                  strokeWidth={3.5}
                  strokeDasharray="4 10"
                  opacity={0.35}
                />
              )}
              {robot.activePathD && robot.decision !== 'HOLD' && (
                <path
                  d={robot.activePathD}
                  stroke="#344675"
                  strokeWidth={6}
                  strokeDasharray={robot.rerouted ? '10 8' : '14 10'}
                  opacity={0.92}
                />
              )}
            </g>
          )}

          {/* Corridors (clipped cleanly at Keskustori square boundary) */}
          {corridors.map((a) => {
          const geo = SLOTS[a.mapSlot as keyof typeof SLOTS]
          if (!geo) return null
          const k = slotIndex[a.id] ?? 0
          const l = level(a, maxRef?.[a.id])
          const width = 14 + l * 16
          const sev = activeAlertSeverity(a, weather)
          const color = corridorColor(a, weather, l)
          const base = baselineAreas?.find((b) => b.id === a.id)
          const fwd = geo.flowToCenter || isForward(geo, a.direction)
          const dimmed = Boolean(hover && hover !== a.id)
          const isOpen = openSet.has(a.id)
          const speed = Math.max(0.6, 2.6 - l * 2)
          return (
            <g
              key={a.id}
              transform={`translate(${geo.stack[0] * k} ${geo.stack[1] * k})`}
              opacity={dimmed ? 0.45 : 1}
              className={pinMode ? 'cursor-crosshair transition-opacity duration-200' : 'cursor-pointer transition-opacity duration-200'}
              onMouseEnter={() => {
                if (pinMode) return
                setHover(a.id)
                if (dismissedHover === a.id) setDismissedHover(null)
              }}
              onMouseLeave={() => {
                setHover((cur) => (cur === a.id ? null : cur))
                setDismissedHover((cur) => (cur === a.id ? null : cur))
              }}
              onClick={(e) => {
                if (pinMode) return
                e.stopPropagation()
                toggleBox(a.id)
              }}
            >
              <path d={geo.path} fill="none" stroke="transparent" strokeWidth="56" />
              {base && !base.offline && (
                <path
                  d={geo.path}
                  fill="none"
                  stroke="#4b5a8c"
                  strokeOpacity="0.35"
                  strokeWidth={14 + level(base, maxRef?.[a.id]) * 16 + 10}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray="3 9"
                />
              )}
              <path
                d={geo.path}
                fill="none"
                stroke={color}
                strokeOpacity={a.offline ? 1 : 0.9}
                strokeWidth={width}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={a.offline ? '18 14' : undefined}
                style={{ transition: 'stroke 400ms, stroke-width 400ms' }}
              />
              {!a.offline && (
                <path
                  d={geo.path}
                  fill="none"
                  stroke={geo.flowFade ? `url(#flow-fade-${a.mapSlot})` : '#fff'}
                  strokeOpacity={geo.flowFade ? undefined : 0.85}
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeDasharray="2 38"
                  className="animate-flow"
                  style={{
                    animationDuration: `${speed}s`,
                    animationDirection: fwd ? 'normal' : 'reverse',
                    animationPlayState: twoWay(a.direction) ? 'paused' : 'running',
                  }}
                  markerEnd={fwd || twoWay(a.direction) ? 'url(#chev)' : undefined}
                  markerStart={!fwd || twoWay(a.direction) ? 'url(#chev)' : undefined}
                />
              )}
              {/* Clickable sensor node circle (toggles entrance details box) */}
              <g
                transform={`translate(${geo.node[0]} ${geo.node[1]})`}
                data-entrance-node={a.id}
                role="button"
                tabIndex={pinMode ? -1 : 0}
                aria-label={`${isOpen ? 'Hide' : 'Show'} ${a.name} details`}
                aria-expanded={isOpen}
                onKeyDown={(e) => {
                  if (!pinMode && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault()
                    toggleBox(a.id)
                  }
                }}
              >
                <title>{`${a.name} — click circle to ${isOpen ? 'hide' : 'show'} details`}</title>
                <circle r="32" fill="transparent" />
                {sev && (
                  <circle
                    r="26"
                    fill="none"
                    stroke={sev === 'high' ? '#b33228' : '#d4941a'}
                    strokeWidth="5"
                    className="animate-pulse-ring origin-center [transform-box:fill-box]"
                  />
                )}
                <circle
                  r="16"
                  fill="#fff"
                  stroke={
                    a.offline
                      ? '#b33228'
                      : sev === 'high'
                        ? '#b33228'
                        : sev === 'medium' || a.sampleCount < 15
                          ? '#d4941a'
                          : '#1c5c47'
                  }
                  strokeWidth="4"
                />
                {a.offline ? (
                  <path d="M-7 -7 L7 7" stroke="#b33228" strokeWidth="4" strokeLinecap="round" />
                ) : (
                  <circle
                    r="6.5"
                    fill={
                      sev === 'high'
                        ? '#b33228'
                        : sev === 'medium' || a.sampleCount < 15
                          ? '#d4941a'
                          : '#2d7558'
                    }
                  />
                )}
                {(active === a.id || isOpen) && (
                  <circle
                    r="23"
                    fill="none"
                    stroke="#1c2321"
                    strokeWidth={isOpen ? '3' : '2'}
                    strokeDasharray={isOpen ? undefined : '5 4'}
                  />
                )}
              </g>
            </g>
          )
        })}
          </g>
        </g>

        {/* Robot hold point, destination pin & animated unit (kept outside the clipped corridor group so Chromium <animateMotion> never clips sibling corridors) */}
        {robot && (
          <g clipPath="url(#square-clip)">
            {/* Hold point H in HUOLTOALUE */}
            <g transform={`translate(${ROBOT.holdPoint[0]} ${ROBOT.holdPoint[1]})`}>
              <rect x="-16" y="-16" width="32" height="32" fill={robot.decision === 'HOLD' ? '#b77911' : '#fff'} stroke="#b77911" strokeWidth="3" />
              <text y="0" textAnchor="middle" dominantBaseline="central" fontSize="18" fontWeight="700" fill={robot.decision === 'HOLD' ? '#fff' : '#b77911'}>
                H
              </text>
            </g>

            {/* Target pin marker */}
            <g transform={`translate(${robot.target.x} ${robot.target.y})`}>
              <circle
                r="24"
                fill="none"
                stroke={robot.decision === 'HOLD' ? '#b77911' : '#344675'}
                strokeWidth="2.5"
                strokeDasharray="5 4"
                opacity="0.85"
              />
              <path d="M-30 0 L-14 0 M14 0 L30 0 M0 -30 L0 -14 M0 14 L0 30" stroke={robot.decision === 'HOLD' ? '#b77911' : '#344675'} strokeWidth="2.5" />
              <rect
                x="-8"
                y="-8"
                width="16"
                height="16"
                fill={robot.decision === 'HOLD' ? '#b77911' : '#344675'}
                stroke="#fff"
                strokeWidth="3"
              />
            </g>

            {/* Animated Puhdas-01 unit */}
            <g key={`${robot.decision}-${robot.activePathD ?? 'hold'}`}>
              {robot.decision !== 'HOLD' && robot.activePathD ? (
                <g>
                  <circle r="22" fill="#344675" opacity="0.2" />
                  <circle r="13" fill="#344675" stroke="#fff" strokeWidth="3.5" />
                  <animateMotion dur="12s" repeatCount="indefinite" path={robot.activePathD} rotate="auto" />
                </g>
              ) : (
                <g transform={`translate(${ROBOT.holdPoint[0] + 34} ${ROBOT.holdPoint[1] - 28})`}>
                  <circle r="22" fill="#344675" opacity="0.2" className="animate-pulse-ring origin-center [transform-box:fill-box]" />
                  <circle r="13" fill="#344675" stroke="#fff" strokeWidth="3.5" />
                </g>
              )}
            </g>
          </g>
        )}

        {/* Crisp Keskustori square border rendered cleanly on top of clipped interior */}
        <path d={SQUARE_PATH} fill="none" stroke={sim ? '#cdd2e4' : '#ddd7ca'} strokeWidth="3" pointerEvents="none" />

        {/* Street labels outside Keskustori square */}
        <g className="fill-faint" fontSize="16" fontWeight="600" letterSpacing="3">
          <text x="300" y="1235" dominantBaseline="central">HÄMEENKATU</text>
          <text x="1872" y="798" transform="rotate(90 1872 798)" textAnchor="middle" dominantBaseline="central" fontSize="14">
            TAMPEREEN TEATTERI
          </text>
        </g>
      </svg>

      {/* HTML overlay: entrance detail boxes (hover to preview, click lane circle to toggle pinned) */}
      {corridors.map((a) => {
        const isPinned = openSet.has(a.id)
        const isHoverPreview = !isPinned && !pinMode && hover === a.id && dismissedHover !== a.id
        if (!isPinned && !isHoverPreview) return null
        const geo = SLOTS[a.mapSlot as keyof typeof SLOTS]
        if (!geo) return null
        const k = slotIndex[a.id] ?? 0
        const p = toPct(geo.label[0] + geo.stack[2] * k, geo.label[1] + geo.stack[3] * k)
        const al = alertByArea[a.id]
        const tx = geo.labelAlign === 'right' ? '-100%' : geo.labelAlign === 'left' ? '0' : '-50%'
        const high = activeAlertSeverity(a, weather) === 'high'
        const conditions = deriveEntranceConditions(a, weather, al)
        return (
          <div
            key={a.id}
            data-entrance-box={a.id}
            data-pinned={isPinned ? 'true' : 'false'}
            onMouseEnter={() => isPinned && setHover(a.id)}
            onMouseLeave={() => isPinned && setHover(null)}
            className={`absolute z-20 hidden w-[202px] rounded-[6px] border bg-white px-2.5 py-2 text-left sm:block ${
              isHoverPreview ? 'pointer-events-none' : ''
            } ${
              active === a.id ? 'border-ink' : a.rising ? (high ? 'border-danger' : 'border-warn') : 'border-line-strong'
            }`}
            style={{ left: p.left, top: p.top, transform: `translate(${tx}, -50%)` }}
          >
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex min-w-0 items-center gap-1.5">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ background: corridorColor(a, weather, level(a, maxRef?.[a.id])) }}
                />
                <span className="truncate text-[11px] font-semibold leading-none text-ink">{a.name}</span>
              </div>
              {isPinned ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    toggleBox(a.id)
                  }}
                  aria-label={`Close ${a.name} details`}
                  className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] text-faint hover:bg-canvas hover:text-ink"
                >
                  <X size={10} />
                </button>
              ) : (
                <span className="shrink-0 text-[9.5px] font-medium text-faint">Click to pin</span>
              )}
            </div>

            <div className="mt-1.5 flex items-baseline justify-between gap-2 whitespace-nowrap">
              {a.offline ? (
                <span className="flex items-center gap-1 text-[11.5px] font-semibold text-danger">
                  <WifiOff size={10} /> No data
                </span>
              ) : (
                <>
                  <div className="flex items-baseline gap-1">
                    <span className="font-display text-[15px] font-bold leading-none tnum text-ink">{fmt(a.latestCount)}</span>
                    <span className="text-[10px] text-muted">/ 15m</span>
                    <span className={`text-[10.5px] font-semibold tnum ${a.rising ? (high ? 'text-danger' : 'text-warn-ink') : 'text-muted'}`}>
                      {pct(a.changePercent)}
                    </span>
                  </div>
                  <span className="text-[10px] tnum text-muted">
                    prev {fmt(a.previousCount)}
                  </span>
                </>
              )}
            </div>

            {/* Situational condition icons */}
            <div className="mt-1.5 flex flex-wrap gap-1 border-t border-line pt-1.5">
              {conditions.map((c) => (
                <span
                  key={c.id}
                  title={c.detail}
                  className={`inline-flex items-center gap-1 rounded-[4px] border px-1.5 py-0.5 text-[9.5px] font-medium leading-none ${TONE_CLASS[c.tone]}`}
                >
                  <ConditionIcon icon={c.icon} size={9.5} />
                  {c.label}
                </span>
              ))}
            </div>
          </div>
        )
      })}

      {robot && (
        <div
          className="absolute z-10 hidden items-center gap-1.5 whitespace-nowrap rounded-[6px] bg-sim px-2.5 py-1 text-[11px] font-semibold leading-none text-white sm:flex"
          style={{ ...toPct(1572, 422), transform: 'translate(-50%, -100%)' }}
        >
          <Bot size={12} /> Puhdas-01 ({robot.decision.toLowerCase()})
        </div>
      )}

      {/* Pin-mode instruction banner */}
      {pinMode && (
        <div className="pointer-events-none absolute left-1/2 top-2.5 z-20 flex max-w-[calc(100%-16px)] -translate-x-1/2 items-center gap-1.5 rounded-[6px] bg-sim px-3 py-1.5 text-[11px] font-semibold text-white sm:text-[12px]">
          <Crosshair size={12} className="shrink-0" />
          <span className="truncate sm:hidden">Tap map to set destination</span>
          <span className="hidden whitespace-nowrap sm:inline">Click anywhere on Keskustori to set Puhdas-01 destination</span>
        </div>
      )}
      </div>

      {/* Mobile-only compact entrance grid below map (zero overlapping map chips on <640px screens) */}
      <div className="grid grid-cols-2 divide-x divide-y divide-line border-t border-line bg-surface sm:hidden">
        {corridors.map((a) => {
          const al = alertByArea[a.id]
          const high = activeAlertSeverity(a, weather) === 'high'
          const conditions = deriveEntranceConditions(a, weather, al)
          return (
            <button
              key={a.id}
              type="button"
              onClick={() => onFocusArea?.(focusedAreaId === a.id ? null : a.id)}
              className={`px-3 py-2.5 text-left ${active === a.id ? 'bg-canvas/70' : ''}`}
            >
              <div className="flex items-center gap-1.5">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ background: corridorColor(a, weather, level(a, maxRef?.[a.id])) }}
                />
                <span className="truncate text-[11.5px] font-medium text-ink-2">{a.name.replace(' Entrance', '')}</span>
                {a.rising && (
                  <span className={`ml-auto rounded-[4px] px-1.5 py-0.5 text-[9.5px] font-semibold leading-none text-white ${high ? 'bg-danger' : 'bg-warn'}`}>
                    Rising
                  </span>
                )}
              </div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="font-display text-[15px] font-bold tnum text-ink">{a.offline ? 'Offline' : fmt(a.latestCount)}</span>
                {!a.offline && (
                  <span className={`text-[11px] font-semibold tnum ${a.rising ? (high ? 'text-danger' : 'text-warn-ink') : 'text-muted'}`}>
                    {pct(a.changePercent)}
                  </span>
                )}
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {conditions.slice(0, 3).map((c) => (
                  <span
                    key={c.id}
                    title={c.detail}
                    className={`inline-flex items-center gap-1 rounded-[4px] border px-1.5 py-0.5 text-[9.5px] font-medium leading-none ${TONE_CLASS[c.tone]}`}
                  >
                    <ConditionIcon icon={c.icon} size={9} />
                    {c.label}
                  </span>
                ))}
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}

function rank(a: OperationalAlert) {
  return a.severity === 'high' ? 0 : a.severity === 'medium' ? 1 : 2
}

export function MapLegend({ sim = false, showRobot = true }: { sim?: boolean; showRobot?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11.5px] font-medium text-muted">
      <span className="flex items-center gap-1.5">
        <span className="h-2 w-4 rounded-[2px] bg-[#2d7558]" /> Calm
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-2 w-4 rounded-[2px] bg-[#d4941a]" /> Medium alert
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-2 w-4 rounded-[2px] bg-[#b33228]" /> High alert
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-full border-2 border-danger" /> Offline
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-full border border-dashed border-line-strong" /> Not monitored
      </span>
      {sim && showRobot && (
        <span className="flex items-center gap-1.5">
          <span className="h-0 w-4 border-t-2 border-dashed border-sim" /> Robot route
        </span>
      )}
    </div>
  )
}
