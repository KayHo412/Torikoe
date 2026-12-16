import { useMemo, useState } from 'react'
import { Bot, Bus, CloudSnow, Wind, WifiOff } from 'lucide-react'
import type { EvaluatedArea, OperationalAlert, TransitSnapshot, WeatherSnapshot } from '../../api/types'
import { fmt, fmt1, pct } from '../../lib/format'
import { ENTRANCES, ROBOT, SLOTS, SQUARE_PATH, STALLS, VIEWBOX, toPct, type SlotGeometry } from './mapLayout'

export type RobotDecision = 'HOLD' | 'MOVE' | 'REROUTE'

interface Props {
  areas: EvaluatedArea[]
  alerts?: OperationalAlert[]
  weather?: WeatherSnapshot | null
  transit?: TransitSnapshot | null
  focusedAreaId?: string | null
  onFocusArea?: (id: string | null) => void
  mode?: 'real' | 'simulated'
  baselineAreas?: EvaluatedArea[]
  maxRef?: Record<string, number>
  robot?: { decision: RobotDecision }
}

function level(a: EvaluatedArea, ref?: number) {
  const r = ref ?? Math.max(40, ...a.readings) * 1.15
  return Math.max(0, Math.min(1, a.latestCount / Math.max(r, 1)))
}

function flowColor(l: number) {
  if (l < 0.45) return '#86b69d'
  if (l < 0.7) return '#2d7558'
  if (l < 0.88) return '#c98a1b'
  return '#b23a32'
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
  transit,
  focusedAreaId,
  onFocusArea,
  mode = 'real',
  baselineAreas,
  maxRef,
  robot,
}: Props) {
  const [hover, setHover] = useState<string | null>(null)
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
  const hovered = corridors.find((a) => a.id === hover)

  return (
    <div>
      <div className="relative w-full select-none" style={{ aspectRatio: `${VIEWBOX.w} / ${VIEWBOX.h}` }}>
      <svg
        viewBox={`${VIEWBOX.x} ${VIEWBOX.y} ${VIEWBOX.w} ${VIEWBOX.h}`}
        className="absolute inset-0 h-full w-full"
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

        {/* Square */}
        <path d={SQUARE_PATH} fill={sim ? '#fafbfe' : '#fcfbf8'} stroke={sim ? '#cdd2e4' : '#ddd7ca'} strokeWidth="3" filter="url(#soft)" />
        <g clipPath="url(#square-clip)">
          <rect x="60" y="240" width="1820" height="960" fill="url(#grid)" />
        </g>

        {/* Official 4 green entrance gate brackets */}
        <g fill="none" stroke="#2d7558" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" opacity="0.45">
          {/* NW Kauppakatu gate */}
          <path d="M278 338 L314 274" />
          {/* NE Vanha kirkko gate */}
          <path d="M1145 445 L1225 445" />
          {/* SW Raatihuone gate */}
          <path d="M264 934 L318 986" />
          {/* SE Hämeenkatu / Teatteri gate */}
          <path d="M1678 1152 L1752 1084" />
        </g>

        {/* Operational zones & official 2026 landmarks */}
        <g>
          {/* Service Area · HUOLTOALUE + WC + STAFF */}
          <rect x="1365" y="452" width="420" height="88" rx="6" fill="#f3f1ec" stroke="#c9c4b8" strokeWidth="2" strokeDasharray="10 8" />
          <rect x="1552" y="458" width="84" height="30" rx="4" fill="#ebe5d7" stroke="#d9d0be" strokeWidth="1.5" />
          <text x="1594" y="478" textAnchor="middle" fontSize="13" fontWeight="600" fill="#7c6a4c">WC</text>
          <rect x="1674" y="458" width="98" height="30" rx="4" fill="#ebe5d7" stroke="#d9d0be" strokeWidth="1.5" />
          <text x="1723" y="478" textAnchor="middle" fontSize="13" fontWeight="600" fill="#7c6a4c">STAFF</text>
          <text x="1645" y="524" textAnchor="middle" className="fill-muted" fontSize="13.5" fontWeight="600" letterSpacing="2">
            SERVICE AREA · HUOLTOALUE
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
          <text x="1495" y="762" textAnchor="middle" fontSize="12.5" fontWeight="600" fill="#7c6a4c" letterSpacing="1">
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
          <text x="1540" y="638" textAnchor="middle" fontSize="19" fontWeight="600" fill="#7c6a4c">
            Glögi restaurant
          </text>
          <text x="1540" y="662" textAnchor="middle" fontSize="14.5" fill="#9a8a6d">
            58 · Glögiravintola
          </text>

          {/* Donut café · 57 (clean rotated rectangle aligned after Stall 4) */}
          <g transform="rotate(15 808 524)">
            <rect x="692" y="472" width="232" height="104" rx="8" fill="#f2ebdd" stroke="#dfd3bc" strokeWidth="2" />
            <text x="808" y="520" textAnchor="middle" fontSize="17" fontWeight="600" fill="#7c6a4c">
              Donut Café · 57
            </text>
            <text x="808" y="541" textAnchor="middle" fontSize="12.5" fill="#9a8a6d">
              Munkkikahvila
            </text>
          </g>

          {/* NW Staff & Info (+) huts parallel to Stalls 2–4 */}
          <g transform="rotate(32 532 308)">
            <rect x="488" y="290" width="88" height="36" rx="4" fill="#ebe5d7" stroke="#d9d0be" strokeWidth="1.5" />
            <text x="532" y="313" textAnchor="middle" fontSize="13" fontWeight="600" fill="#7c6a4c">STAFF</text>
          </g>
          <g transform="rotate(32 624 366)">
            <rect x="572" y="348" width="104" height="36" rx="4" fill="#e5efe9" stroke="#bfd6c8" strokeWidth="1.5" />
            <text x="624" y="371" textAnchor="middle" fontSize="13.5" fontWeight="700" fill="#1f5a43">INFO +</text>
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

          {/* Aito Sauna · 59 (3 crisp dark structures) */}
          <rect x="888" y="1014" width="96" height="32" rx="3" fill="#3a423f" opacity="0.82" />
          <rect x="888" y="1062" width="96" height="32" rx="3" fill="#3a423f" opacity="0.82" />
          <rect x="992" y="1062" width="66" height="32" rx="3" fill="#3a423f" opacity="0.82" />
          <text x="955" y="998" textAnchor="middle" fontSize="14.5" fontWeight="600" fill="#6b716d">
            Aito Sauna · 59
          </text>

          {/* Southeast entertainment plaza: Red pavilion, Stage, Blue circle, Carousel · 61 */}
          <circle cx="1396" cy="1008" r="32" fill="#e8d0cc" stroke="#dbb8b2" strokeWidth="1.5" />
          <g transform="rotate(-22 1514 1006)">
            <rect x="1472" y="976" width="84" height="60" rx="5" fill="#efe4cf" stroke="#dccba9" strokeWidth="1.8" />
            <text x="1514" y="1011" textAnchor="middle" fontSize="15" fontWeight="600" fill="#7c6a4c">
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
            <text x="1736" y="897" textAnchor="middle" fontSize="14.5" fontWeight="600" fill="#7c6a4c">
              61
            </text>
          </g>

          {/* Small kiosk near Northeast entrance (matches official map, clear of robot path) */}
          <rect x="1232" y="454" width="36" height="24" rx="3" fill="#eee7d8" stroke="#dcd2be" strokeWidth="1.5" transform="rotate(24 1250 466)" />
        </g>

        {/* Stalls (57 numbered wooden huts with crisp upright numbers) */}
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
                y={cy + 5}
                textAnchor="middle"
                fontSize="14"
                fill="#8e8574"
                fontWeight="600"
                transform={`rotate(${-r} ${cx} ${cy})`}
              >
                {n}
              </text>
            </g>
          ))}
        </g>

        {/* Street labels */}
        <g className="fill-faint" fontSize="16" fontWeight="600" letterSpacing="3">
          <text x="300" y="1236">HÄMEENKATU</text>
          <text x="1878" y="760" transform="rotate(90 1878 760)" textAnchor="middle" fontSize="14">
            TAMPEREEN TEATTERI
          </text>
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

        {/* Robot routes (simulated) */}
        {robot && (
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path
              d={ROBOT.alternative}
              stroke="#4b5a8c"
              strokeWidth={robot.decision === 'REROUTE' ? 6 : 3.5}
              strokeDasharray="4 12"
              opacity={robot.decision === 'REROUTE' ? 0.95 : 0.35}
            />
            <path
              d={ROBOT.planned}
              stroke="#4b5a8c"
              strokeWidth={robot.decision === 'MOVE' ? 6 : 3.5}
              strokeDasharray="14 10"
              opacity={robot.decision === 'REROUTE' ? 0.3 : 0.9}
            />
          </g>
        )}

        {/* Corridors */}
        {corridors.map((a) => {
          const geo = SLOTS[a.mapSlot as keyof typeof SLOTS]
          if (!geo) return null
          const k = slotIndex[a.id] ?? 0
          const l = level(a, maxRef?.[a.id])
          const width = 14 + l * 16
          const color = a.offline ? '#c9c4b8' : flowColor(l)
          const base = baselineAreas?.find((b) => b.id === a.id)
          const fwd = geo.flowToCenter || isForward(geo, a.direction)
          const dimmed = active && active !== a.id
          const speed = Math.max(0.6, 2.6 - l * 2)
          return (
            <g
              key={a.id}
              transform={`translate(${geo.stack[0] * k} ${geo.stack[1] * k})`}
              opacity={dimmed ? 0.4 : 1}
              className="cursor-pointer transition-opacity duration-300"
              onMouseEnter={() => setHover(a.id)}
              onMouseLeave={() => setHover(null)}
              onClick={() => onFocusArea?.(focusedAreaId === a.id ? null : a.id)}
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
              {/* Sensor node */}
              <g transform={`translate(${geo.node[0]} ${geo.node[1]})`}>
                {a.rising && !a.offline && (
                  <circle r="26" fill="none" stroke={alertByArea[a.id]?.severity === 'high' ? '#b23a32' : '#c98a1b'} strokeWidth="5" className="animate-pulse-ring origin-center [transform-box:fill-box]" />
                )}
                <circle r="15" fill="#fff" stroke={a.offline ? '#b23a32' : a.sampleCount < 15 ? '#c98a1b' : '#1f5a43'} strokeWidth="4" />
                {a.offline ? (
                  <path d="M-7 -7 L7 7" stroke="#b23a32" strokeWidth="4" strokeLinecap="round" />
                ) : (
                  <circle r="6" fill={a.sampleCount < 15 ? '#c98a1b' : '#2d7558'} />
                )}
                {active === a.id && <circle r="24" fill="none" stroke="#1c2321" strokeWidth="2.5" />}
              </g>
            </g>
          )
        })}

        {/* Robot */}
        {robot && (
          <g>
            <g transform={`translate(${ROBOT.holdPoint[0]} ${ROBOT.holdPoint[1]})`}>
              <rect x="-17" y="-17" width="34" height="34" rx="8" fill={robot.decision === 'HOLD' ? '#c98a1b' : '#fff'} stroke="#c98a1b" strokeWidth="3" />
              <text y="7" textAnchor="middle" fontSize="19" fontWeight="700" fill={robot.decision === 'HOLD' ? '#fff' : '#c98a1b'}>
                H
              </text>
            </g>
            <g key={robot.decision}>
              {robot.decision !== 'HOLD' ? (
                <g>
                  <circle r="24" fill="#4b5a8c" opacity="0.18" />
                  <circle r="15" fill="#4b5a8c" stroke="#fff" strokeWidth="4" />
                  <animateMotion dur="16s" repeatCount="indefinite" path={robot.decision === 'MOVE' ? ROBOT.planned : ROBOT.alternative} rotate="auto" />
                </g>
              ) : (
                <g transform={`translate(${ROBOT.holdPoint[0] + 34} ${ROBOT.holdPoint[1] - 28})`}>
                  <circle r="24" fill="#4b5a8c" opacity="0.18" className="animate-pulse-ring origin-center [transform-box:fill-box]" />
                  <circle r="15" fill="#4b5a8c" stroke="#fff" strokeWidth="4" />
                </g>
              )}
            </g>
          </g>
        )}
      </svg>

      {/* HTML overlay: corridor chips (desktop/tablet; mobile uses clean 2x2 grid below map to prevent overlap) */}
      {corridors.map((a) => {
        const geo = SLOTS[a.mapSlot as keyof typeof SLOTS]
        if (!geo) return null
        const k = slotIndex[a.id] ?? 0
        const p = toPct(geo.label[0] + geo.stack[2] * k, geo.label[1] + geo.stack[3] * k)
        const al = alertByArea[a.id]
        const tx = geo.labelAlign === 'right' ? '-100%' : geo.labelAlign === 'left' ? '0' : '-50%'
        const high = al?.severity === 'high'
        return (
          <button
            key={a.id}
            type="button"
            onMouseEnter={() => setHover(a.id)}
            onMouseLeave={() => setHover(null)}
            onClick={() => onFocusArea?.(focusedAreaId === a.id ? null : a.id)}
            className={`absolute z-10 hidden border bg-white px-2 py-1 text-left transition-colors sm:block ${
              active === a.id ? 'border-ink' : a.rising ? (high ? 'border-danger' : 'border-warn') : 'border-line-strong'
            } ${hover && hover !== a.id ? 'opacity-65' : ''}`}
            style={{ left: p.left, top: p.top, transform: `translate(${tx}, -50%)` }}
          >
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5" style={{ background: a.offline ? '#c5c1b5' : flowColor(level(a, maxRef?.[a.id])) }} />
              <span className="text-[10.5px] font-medium leading-tight whitespace-nowrap text-ink-2">{a.name}</span>
              {a.offline ? (
                <span className="border border-line bg-canvas px-1 font-mono text-[8.5px] font-bold tracking-wider text-muted">OFFLINE</span>
              ) : a.rising ? (
                <span className={`px-1 font-mono text-[8.5px] font-bold tracking-wider text-white ${high ? 'bg-danger' : 'bg-warn'}`}>RISING</span>
              ) : null}
            </span>
            <span className="mt-0.5 flex items-baseline gap-1.5 whitespace-nowrap">
              {a.offline ? (
                <span className="flex items-center gap-1 text-[11.5px] font-semibold text-muted">
                  <WifiOff size={11} /> No data
                </span>
              ) : (
                <>
                  <span className="font-mono text-[12.5px] font-semibold tnum text-ink">{fmt(a.latestCount)}</span>
                  <span className="font-mono text-[9.5px] text-faint">/15m</span>
                  <span className={`font-mono text-[10.5px] font-semibold tnum ${a.rising ? (high ? 'text-danger' : 'text-warn-ink') : 'text-muted'}`}>{pct(a.changePercent)}</span>
                </>
              )}
            </span>
          </button>
        )
      })}

      {/* Weather readout */}
      {weather !== undefined && (
        <div className="absolute z-10 whitespace-nowrap border border-line-strong bg-white px-2.5 py-1.5" style={{ ...toPct(1895, 240), transform: 'translateX(-100%)' }}>
          <div className="font-mono text-[9px] font-semibold uppercase tracking-[0.1em] text-faint">{weather?.stationName ?? 'Weather station'}</div>
          <div className="mt-0.5 flex items-center gap-2.5 font-mono text-[12px] font-semibold tnum text-ink">
            <span className="flex items-center gap-1">
              <CloudSnow size={13} className="text-forest-600" />
              {fmt1(weather?.temperatureC)} °C
            </span>
            <span className="flex items-center gap-1">
              <Wind size={13} className="text-forest-600" />
              {fmt1(weather?.windSpeedMs)} m/s
            </span>
          </div>
        </div>
      )}

      {robot && (
        <div className="absolute z-10 hidden items-center gap-1.5 whitespace-nowrap border border-sim bg-sim px-2 py-1 font-mono text-[10.5px] font-semibold text-white sm:flex" style={{ ...toPct(1895, 404), transform: 'translate(-100%, -50%)' }}>
          <Bot size={12} /> Puhdas-01 · {robot.decision}
        </div>
      )}

      {/* Transit wave tag above Keskustori tram & bus stop */}
      {transit?.surgeDetected && (
        <div
          className="absolute z-10 hidden items-center gap-1.5 whitespace-nowrap border border-warn bg-warn-soft px-2 py-1 font-mono text-[10px] font-semibold text-warn-ink sm:flex"
          style={{ ...toPct(835, 1212), transform: 'translate(-50%, -100%)' }}
        >
          <Bus size={11} />
          Transit wave · ~{transit.estimatedWaveEtaMin ?? 10} min
        </div>
      )}

      {/* Hover tooltip */}
      {hovered && (() => {
        const geo = SLOTS[hovered.mapSlot as keyof typeof SLOTS]
        if (!geo) return null
        const kk = slotIndex[hovered.id] ?? 0
        const p = toPct(geo.node[0] + geo.stack[0] * kk, geo.node[1] + geo.stack[1] * kk)
        const below = parseFloat(p.top) < 40
        return (
          <div
            className="pointer-events-none absolute z-20 w-60 border border-ink bg-white p-3"
            style={{ left: p.left, top: p.top, transform: `translate(-50%, ${below ? '24px' : 'calc(-100% - 24px)'})` }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-[13px] font-semibold">{hovered.name}</span>
              <span className="truncate font-mono text-[10px] text-muted">{hovered.sensorId}</span>
            </div>
            <div className="mt-0.5 text-[11px] text-muted">
              {geo.entrance}
              {hovered.direction ? ` · ${hovered.direction}` : ''}
            </div>
            <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 border-t border-line pt-2 text-[11.5px]">
              <dt className="text-muted">Readings / 15m</dt>
              <dd className="text-right font-mono font-semibold tnum">{hovered.offline ? 'No data' : fmt(hovered.latestCount)}</dd>
              <dt className="text-muted">Previous</dt>
              <dd className="text-right font-mono tnum">{fmt(hovered.previousCount)}</dd>
              <dt className="text-muted">Change</dt>
              <dd className="text-right font-mono tnum">{hovered.offline ? '—' : pct(hovered.changePercent)}</dd>
              <dt className="text-muted">Samples</dt>
              <dd className={`text-right font-mono tnum ${hovered.sampleCount < 15 ? 'text-warn-ink' : ''}`}>{hovered.sampleCount}/15</dd>
              <dt className="text-muted">Projected +15m</dt>
              <dd className="text-right font-mono tnum">{hovered.offline ? '—' : fmt(hovered.projection.in15Min)}</dd>
            </dl>
          </div>
        )
      })()}
      </div>

      {/* Mobile-only compact entrance grid below map (zero overlapping map chips on <640px screens) */}
      <div className="grid grid-cols-2 divide-x divide-y divide-line border-t border-line bg-surface sm:hidden">
        {corridors.map((a) => {
          const al = alertByArea[a.id]
          const high = al?.severity === 'high'
          return (
            <button
              key={a.id}
              type="button"
              onClick={() => onFocusArea?.(focusedAreaId === a.id ? null : a.id)}
              className={`px-3 py-2 text-left ${active === a.id ? 'bg-canvas/70' : ''}`}
            >
              <div className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 shrink-0" style={{ background: a.offline ? '#c5c1b5' : flowColor(level(a, maxRef?.[a.id])) }} />
                <span className="truncate text-[11px] font-medium text-ink-2">{a.name.replace(' Entrance', '')}</span>
                {a.rising && (
                  <span className={`ml-auto px-1 font-mono text-[8.5px] font-bold text-white ${high ? 'bg-danger' : 'bg-warn'}`}>RISING</span>
                )}
              </div>
              <div className="mt-0.5 flex items-baseline gap-1.5 font-mono">
                <span className="text-[13px] font-semibold tnum text-ink">{a.offline ? 'Offline' : fmt(a.latestCount)}</span>
                {!a.offline && (
                  <span className={`text-[10.5px] font-semibold tnum ${a.rising ? (high ? 'text-danger' : 'text-warn-ink') : 'text-muted'}`}>
                    {pct(a.changePercent)}
                  </span>
                )}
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
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 font-mono text-[10.5px] text-muted">
      <span className="flex items-center gap-1.5">
        <span className="flex h-2 overflow-hidden">
          <span className="w-3 bg-[#86b69d]" />
          <span className="w-3 bg-[#2d7558]" />
          <span className="w-3 bg-warn" />
          <span className="w-3 bg-danger" />
        </span>
        Flow level
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 border-2 border-warn" /> Rising
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 border-2 border-danger" /> Offline
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 border border-dashed border-line-strong" /> Not monitored
      </span>
      {sim && (
        <>
          <span className="flex items-center gap-1.5">
            <span className="h-0 w-4 border-t-2 border-dotted border-sim" /> Baseline
          </span>
          {showRobot && (
            <span className="flex items-center gap-1.5">
              <span className="h-0 w-4 border-t-2 border-dashed border-sim" /> Robot route
            </span>
          )}
        </>
      )}
    </div>
  )
}
