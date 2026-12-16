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
          {/* Teatteri (E) */}
          <path d="M1878 400 L1878 1290" stroke="#e7e3da" strokeWidth="46" />
          {/* Hämeenkatu: sidewalk + cycle lane + carriageway with tram */}
          <rect x="40" y="1155" width="1870" height="50" fill="#f1eee7" />
          <rect x="40" y="1205" width="1870" height="62" fill="#e7e3da" />
          <path d="M40 1224 L1910 1224 M40 1248 L1910 1248" stroke="#b9b2a3" strokeWidth="2.5" />
          <path d="M40 1224 L1910 1224 M40 1248 L1910 1248" stroke="#b9b2a3" strokeWidth="7" strokeDasharray="2 14" />
        </g>
        <g>
          <rect x="760" y="1256" width="150" height="10" rx="2" fill="#fff" stroke="#c9c4b8" strokeWidth="1.5" />
          <text x="835" y="1284" textAnchor="middle" fontSize="14" fontWeight="600" fill="#6b716d">
            Keskustori tram & bus stop
          </text>
          <text x="1420" y="1284" textAnchor="middle" fontSize="13" fontWeight="600" fill="#9a9f9b" letterSpacing="2">
            TRAM LINE · RATIKKA
          </text>
        </g>

        {/* Square */}
        <path d={SQUARE_PATH} fill={sim ? '#fafbfe' : '#fcfbf8'} stroke={sim ? '#cdd2e4' : '#ddd7ca'} strokeWidth="3" filter="url(#soft)" />
        <g clipPath="url(#square-clip)">
          <rect x="60" y="250" width="1820" height="960" fill="url(#grid)" />
        </g>

        {/* Operational zones */}
        <g>
          <rect x="1330" y="478" width="470" height="78" rx="6" fill="#f3f1ec" stroke="#c9c4b8" strokeWidth="2.5" strokeDasharray="10 8" />
          <text x="1565" y="532" textAnchor="middle" className="fill-muted" fontSize="17" fontWeight="600" letterSpacing="2">
            SERVICE AREA · HUOLTOALUE
          </text>
          {/* Glögi restaurant + terrace */}
          <rect x="1330" y="562" width="355" height="258" rx="10" fill="#f2ebdd" stroke="#e1d6c1" strokeWidth="2" />
          <rect x="1440" y="772" width="106" height="34" rx="4" fill="#e9dcc3" />
          <text x="1507" y="672" textAnchor="middle" fontSize="19" fontWeight="600" fill="#7c6a4c">
            Glögi restaurant
          </text>
          <text x="1507" y="696" textAnchor="middle" fontSize="15" fill="#9a8a6d">
            58
          </text>
          {/* Donut café */}
          <path d="M722 448 L960 540 L936 642 L696 592 Z" fill="#f2ebdd" stroke="#e1d6c1" strokeWidth="2" />
          <text x="828" y="552" textAnchor="middle" fontSize="17" fontWeight="600" fill="#7c6a4c" transform="rotate(12 828 552)">
            Donut Café · 57
          </text>
          {/* Staff / info */}
          <rect x="515" y="290" width="92" height="40" rx="4" fill="#eee7d8" transform="rotate(28 561 310)" />
          <rect x="605" y="358" width="130" height="38" rx="4" fill="#e5efe9" transform="rotate(28 670 377)" />
          <text x="668" y="384" textAnchor="middle" fontSize="15" fontWeight="600" fill="#1f5a43" transform="rotate(28 668 384)">
            INFO
          </text>
          {/* Fountain / ice */}
          <circle cx="423" cy="727" r="78" fill="#e1edf2" stroke="#c4dbe5" strokeWidth="6" />
          {/* Christmas tree */}
          <path
            d="M258 840 L268 862 L292 864 L274 880 L280 904 L258 891 L236 904 L242 880 L224 864 L248 862 Z"
            fill="#2d7558"
            opacity="0.85"
          />
          {/* Sauna */}
          <rect x="870" y="1012" width="100" height="34" rx="3" fill="#3a423f" opacity="0.8" />
          <rect x="870" y="1066" width="100" height="34" rx="3" fill="#3a423f" opacity="0.8" />
          <rect x="976" y="1066" width="64" height="34" rx="3" fill="#3a423f" opacity="0.8" />
          <text x="920" y="995" textAnchor="middle" fontSize="15" fontWeight="600" fill="#6b716d">
            Aito Sauna · 59
          </text>
          {/* Stage */}
          <rect x="1475" y="995" width="84" height="60" rx="4" fill="#efe4cf" transform="rotate(-28 1517 1025)" />
          <text x="1516" y="1031" textAnchor="middle" fontSize="15" fontWeight="600" fill="#7c6a4c">
            Stage
          </text>
          <circle cx="1390" cy="1025" r="30" fill="#ead7d3" />
          <circle cx="1645" cy="965" r="48" fill="#e1edf2" />
          <circle cx="1750" cy="898" r="50" fill="#f1e5cf" stroke="#e3d3b4" strokeWidth="3" />
          <text x="1750" y="904" textAnchor="middle" fontSize="15" fill="#9a8a6d">
            61
          </text>
          <rect x="1210" y="512" width="44" height="28" rx="3" fill="#eee7d8" transform="rotate(-30 1232 526)" />
        </g>

        {/* Stalls */}
        <g>
          {STALLS.map(([n, cx, cy, r, w = 74, h = 44]) => (
            <g key={n} transform={`rotate(${r} ${cx} ${cy})`}>
              <rect x={cx - w / 2} y={cy - h / 2} width={w} height={h} rx="5" fill={sim ? '#ebedf3' : '#efe9dd'} stroke={sim ? '#d6d9e5' : '#e0d7c5'} strokeWidth="1.5" />
              <text x={cx} y={cy + 6} textAnchor="middle" fontSize="16" fill="#a79f8d" fontWeight="500">
                {n}
              </text>
            </g>
          ))}
        </g>

        {/* Street labels */}
        <g className="fill-faint" fontSize="17" fontWeight="600" letterSpacing="3">
          <text x="300" y="1236">HÄMEENKATU</text>
          <text x="1884" y="760" transform="rotate(90 1884 760)" textAnchor="middle" fontSize="14">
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

      {/* HTML overlay: corridor chips */}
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
            className={`absolute z-10 rounded-lg border bg-white/95 px-2 py-1 text-left shadow-card backdrop-blur transition-all hover:shadow-lift ${
              active === a.id ? 'border-ink' : a.rising ? (high ? 'border-danger/60' : 'border-warn/70') : 'border-line'
            } ${active && active !== a.id ? 'opacity-50' : ''}`}
            style={{ left: p.left, top: p.top, transform: `translate(${tx}, -50%)` }}
          >
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: a.offline ? '#c9c4b8' : flowColor(level(a, maxRef?.[a.id])) }} />
              <span className="text-[10.5px] font-medium leading-tight whitespace-nowrap text-ink-2">{a.name}</span>
              {a.offline ? (
                <span className="rounded bg-[#ebe8e1] px-1 text-[8.5px] font-bold tracking-wider text-muted">OFFLINE</span>
              ) : a.rising ? (
                <span className={`rounded px-1 text-[8.5px] font-bold tracking-wider text-white ${high ? 'bg-danger' : 'bg-warn'}`}>RISING</span>
              ) : null}
            </span>
            <span className="mt-0.5 flex items-baseline gap-1.5 whitespace-nowrap">
              {a.offline ? (
                <span className="flex items-center gap-1 text-[11.5px] font-semibold text-muted">
                  <WifiOff size={11} /> No data
                </span>
              ) : (
                <>
                  <span className="font-display text-[13px] font-semibold tnum text-ink">{fmt(a.latestCount)}</span>
                  <span className="text-[9.5px] text-faint">/15 min</span>
                  <span className={`text-[10.5px] font-semibold tnum ${a.rising ? (high ? 'text-danger' : 'text-warn-ink') : 'text-muted'}`}>{pct(a.changePercent)}</span>
                </>
              )}
            </span>
          </button>
        )
      })}

      {/* Weather chip */}
      {weather !== undefined && (
        <div className="absolute z-10 whitespace-nowrap rounded-lg border border-line bg-white/95 px-2.5 py-1.5 shadow-card" style={{ ...toPct(1895, 262), transform: 'translateX(-100%)' }}>
          <div className="text-[9px] font-semibold uppercase tracking-[0.1em] text-faint">{weather?.stationName ?? 'Weather station'}</div>
          <div className="mt-0.5 flex items-center gap-2.5 font-display text-[12.5px] font-semibold tnum text-ink">
            <span className="flex items-center gap-1">
              <CloudSnow size={14} className="text-forest-600" />
              {fmt1(weather?.temperatureC)} °C
            </span>
            <span className="flex items-center gap-1">
              <Wind size={14} className="text-forest-600" />
              {fmt1(weather?.windSpeedMs)} m/s
            </span>
          </div>
        </div>
      )}

      {robot && (
        <div className="absolute z-10 flex items-center gap-1.5 rounded-lg bg-sim px-2 py-1 text-[11px] font-semibold text-white shadow-card" style={{ ...toPct(1345, 566) }}>
          <Bot size={13} /> Puhdas-01 · {robot.decision}
        </div>
      )}

      {/* Transit wave pill above Keskustori tram & bus stop */}
      {transit?.surgeDetected && (
        <div
          className="absolute z-10 flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#ecd6a8] bg-warn-soft/95 px-2 py-1 text-[10.5px] font-semibold text-warn-ink shadow-card"
          style={{ ...toPct(835, 1212), transform: 'translate(-50%, -100%)' }}
        >
          <Bus size={12} />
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
            className="pointer-events-none absolute z-20 w-60 rounded-xl border border-line bg-white p-3 shadow-lift"
            style={{ left: p.left, top: p.top, transform: `translate(-50%, ${below ? '24px' : 'calc(-100% - 24px)'})` }}
          >
            <div className="flex items-center justify-between">
              <span className="font-display text-[13.5px] font-semibold">{hovered.name}</span>
              <span className="font-mono text-[10.5px] text-muted">{hovered.sensorId}</span>
            </div>
            <div className="mt-0.5 text-[11.5px] text-muted">
              {geo.entrance}
              {hovered.direction ? ` · ${hovered.direction}` : ''}
            </div>
            <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[12px]">
              <dt className="text-muted">Readings / 15 min</dt>
              <dd className="text-right font-semibold tnum">{hovered.offline ? 'No data' : fmt(hovered.latestCount)}</dd>
              <dt className="text-muted">Previous</dt>
              <dd className="text-right tnum">{fmt(hovered.previousCount)}</dd>
              <dt className="text-muted">Change</dt>
              <dd className="text-right tnum">{hovered.offline ? '—' : pct(hovered.changePercent)}</dd>
              <dt className="text-muted">Samples</dt>
              <dd className={`text-right tnum ${hovered.sampleCount < 15 ? 'text-warn-ink' : ''}`}>{hovered.sampleCount}/15</dd>
              <dt className="text-muted">Projected +15 min</dt>
              <dd className="text-right tnum">{hovered.offline ? '—' : fmt(hovered.projection.in15Min)}</dd>
            </dl>
          </div>
        )
      })()}
    </div>
  )
}

function rank(a: OperationalAlert) {
  return a.severity === 'high' ? 0 : a.severity === 'medium' ? 1 : 2
}

export function MapLegend({ sim = false, showRobot = true }: { sim?: boolean; showRobot?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11.5px] text-muted">
      <span className="flex items-center gap-1.5">
        <span className="flex h-2 overflow-hidden rounded-full">
          <span className="w-3 bg-[#86b69d]" />
          <span className="w-3 bg-[#2d7558]" />
          <span className="w-3 bg-warn" />
          <span className="w-3 bg-danger" />
        </span>
        Flow level (relative to corridor's daily range)
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-full border-2 border-warn" /> Rising
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-full border-2 border-danger" /> Sensor offline
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-full border-2 border-dashed border-line-strong" /> Not monitored
      </span>
      {sim && (
        <>
          <span className="flex items-center gap-1.5">
            <span className="h-0 w-4 border-t-2 border-dotted border-sim" /> Real baseline
          </span>
          {showRobot && (
            <span className="flex items-center gap-1.5">
              <span className="h-0 w-4 border-t-2 border-dashed border-sim" /> Robot route (preview)
            </span>
          )}
        </>
      )}
    </div>
  )
}
