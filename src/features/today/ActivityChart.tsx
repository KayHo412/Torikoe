import { useMemo, useState } from 'react'
import { CartesianGrid, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { DashboardResponse, SeriesResponse, TimelineResponse } from '../../api/types'
import { corridorColors, fmt, isCorridor } from '../../lib/format'

type Row = Record<string, number | string | null | undefined>

export default function ActivityChart({
  timeline,
  series,
  cache,
  version,
  current,
  onSelect,
}: {
  timeline: TimelineResponse
  series: SeriesResponse | null
  cache: Map<number, DashboardResponse>
  version: number
  current: DashboardResponse
  onSelect: (i: number) => void
}) {
  const [range, setRange] = useState<'window' | 'day'>('window')
  const [hidden, setHidden] = useState<Set<string>>(new Set())
  const corridors = current.areas.filter(isCorridor)
  const colors = corridorColors(current.areas)

  const rows: Row[] = useMemo(() => {
    if (range === 'window') {
      const n = current.timestamps.length
      return current.timestamps.map((ts, i) => {
        const row: Row = { ts }
        for (const a of corridors) row[a.id] = i === n - 1 && a.offline ? null : (a.readings[i] ?? null)
        return row
      })
    }
    if (series) {
      const seriesById = new Map(series.areas.map((a) => [a.id, a.counts]))
      return series.slots.map((s, slotIdx) => {
        const row: Row = { ts: s.timestamp }
        for (const a of corridors) {
          const counts = seriesById.get(a.id)
          row[a.id] = counts ? (counts[slotIdx] ?? null) : null
        }
        return row
      })
    }
    return timeline.slots.map((s) => {
      const d = cache.get(s.index)
      const row: Row = { ts: s.timestamp }
      for (const a of corridors) {
        const x = d?.areas.find((y) => y.id === a.id)
        row[a.id] = !d ? undefined : !x || x.offline || x.sampleCount === 0 ? null : x.latestCount
      }
      return row
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [range, current, timeline, series, version])

  // Hatched bands where a corridor has no data (distinct from a plotted 0).
  const gaps = useMemo(() => {
    const out: Array<{ id: string; x1: string; x2: string }> = []
    for (const a of corridors) {
      let start = -1
      rows.forEach((r, i) => {
        const missing = r[a.id] === null
        if (missing && start === -1) start = i
        if ((!missing || i === rows.length - 1) && start !== -1) {
          const end = missing ? i : i - 1
          out.push({ id: a.id, x1: String(rows[Math.max(0, start - 1)].ts), x2: String(rows[Math.min(rows.length - 1, end + 1)].ts) })
          start = -1
        }
      })
    }
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows])

  const toggle = (id: string) =>
    setHidden((h) => {
      const n = new Set(h)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })

  return (
    <section className="bg-surface">
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-2.5 sm:px-5">
        <h2 className="font-display text-[13px] font-semibold">15-minute readings by entrance</h2>
        <div className="ml-auto flex divide-x divide-line border border-line text-[11px] font-medium">
          {(['window', 'day'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              className={`px-2.5 py-1 transition-colors ${range === r ? 'bg-forest-600 text-white' : 'bg-surface text-muted hover:bg-canvas hover:text-ink'}`}
            >
              {r === 'window' ? `Last ${current.timestamps.length} intervals` : 'Full day'}
            </button>
          ))}
        </div>
      </div>
      <div className="px-4 py-3">
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          {corridors.map((a) => {
            const off = hidden.has(a.id)
            return (
              <button
                key={a.id}
                type="button"
                onClick={() => toggle(a.id)}
                aria-pressed={!off}
                className={`inline-flex items-center gap-1.5 border border-line px-2 py-0.5 text-[11px] font-medium ${off ? 'text-faint' : 'bg-surface text-ink-2 hover:border-line-strong'}`}
              >
                <span className="h-2 w-2" style={{ background: off ? '#d6d2c8' : colors[a.id] }} />
                {a.name}
              </button>
            )
          })}
          <span className="ml-auto flex items-center gap-3 font-mono text-[10px] text-muted">
            <span className="flex items-center gap-1">
              <span className="h-2.5 w-4 border border-line" style={{ background: 'repeating-linear-gradient(45deg,#e2dfd7 0 3px,#f4f3ef 3px 6px)' }} /> No data
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 border border-ink-2 bg-white" /> 0 readings
            </span>
          </span>
        </div>
        <div className="h-[190px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={rows}
              margin={{ top: 6, right: 20, left: -14, bottom: 0 }}
              onClick={(e) => {
                const label = (e as { activeLabel?: string } | null)?.activeLabel
                const i = timeline.slots.findIndex((s) => s.timestamp === label)
                if (i !== -1) onSelect(i)
              }}
            >
              <defs>
                <pattern id="gap-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                  <rect width="6" height="6" fill="#f4f3ef" />
                  <line x1="0" y1="0" x2="0" y2="6" stroke="#dfdcd4" strokeWidth="3" />
                </pattern>
              </defs>
              <CartesianGrid stroke="#ece9e1" vertical={false} />
              <XAxis dataKey="ts" tick={{ fontSize: 10.5, fill: '#8f9591' }} tickLine={false} axisLine={{ stroke: '#dfdcd4' }} interval={range === 'day' ? 3 : 0} />
              <YAxis tick={{ fontSize: 10.5, fill: '#8f9591' }} tickLine={false} axisLine={false} width={42} />
              {gaps
                .filter((g) => !hidden.has(g.id))
                .map((g, i) => (
                  <ReferenceArea key={`${g.id}-${i}`} x1={g.x1} x2={g.x2} fill="url(#gap-hatch)" fillOpacity={1} stroke={colors[g.id]} strokeOpacity={0.3} strokeDasharray="3 3" />
                ))}
              {range === 'day' && <ReferenceLine x={current.replay.currentTimestamp} stroke="#141917" strokeDasharray="3 3" strokeOpacity={0.6} />}
              <Tooltip
                cursor={{ stroke: '#c5c1b5' }}
                content={({ active, label }) => {
                  const row = active ? rows.find((r) => r.ts === label) : null
                  if (!row) return null
                  return (
                    <div className="min-w-44 border border-line-strong bg-white p-2.5">
                      <div className="mb-1 font-mono text-[11.5px] font-semibold tnum">{label}</div>
                      {corridors
                        .filter((a) => !hidden.has(a.id))
                        .map((a) => {
                          const v = row[a.id]
                          return (
                            <div key={a.id} className="flex items-center gap-2 text-[11.5px]">
                              <span className="h-2 w-2" style={{ background: colors[a.id] }} />
                              <span className="flex-1 text-ink-2">{a.name}</span>
                              <span className="font-mono font-semibold tnum">{v === null ? <span className="text-danger">No data</span> : v === undefined ? '…' : fmt(v as number)}</span>
                            </div>
                          )
                        })}
                    </div>
                  )
                }}
              />
              {corridors.map((a) => (
                <Line
                  key={a.id}
                  type="monotone"
                  dataKey={a.id}
                  name={a.name}
                  hide={hidden.has(a.id)}
                  stroke={colors[a.id]}
                  strokeWidth={2}
                  connectNulls={false}
                  isAnimationActive={false}
                  dot={(p: { cx?: number; cy?: number; value?: number | null; index?: number }) =>
                    p.cx !== undefined && p.cy !== undefined && (p.value === 0 || range === 'window') && p.value !== null ? (
                      <circle key={p.index} cx={p.cx} cy={p.cy} r={p.value === 0 ? 3.5 : 2.5} fill={p.value === 0 ? '#fff' : colors[a.id]} stroke={colors[a.id]} strokeWidth={2} />
                    ) : (
                      <g key={p.index} />
                    )
                  }
                  activeDot={{ r: 4, strokeWidth: 0 }}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  )
}
