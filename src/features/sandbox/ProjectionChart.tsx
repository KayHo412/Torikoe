import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { TrendingUp } from 'lucide-react'
import type { EvaluatedArea } from '../../api/types'
import { addMinutes, corridorColors, fmt, isCorridor } from '../../lib/format'

export default function ProjectionChart({ areas, timestamps }: { areas: EvaluatedArea[]; timestamps: string[] }) {
  const corridors = areas.filter(isCorridor)
  const colors = corridorColors(areas)
  const last = timestamps[timestamps.length - 1]
  const n = timestamps.length
  const rows = [
    ...timestamps.map((ts, i) => {
      const r: Record<string, string | number | null> = { ts }
      for (const a of corridors) {
        r[a.id] = i === n - 1 && a.offline ? null : (a.readings[i] ?? null)
        r[`${a.id}_p`] = i === n - 1 && !a.offline ? a.latestCount : null
      }
      return r
    }),
    ...[15, 30].map((m) => {
      const r: Record<string, string | number | null> = { ts: addMinutes(last, m) }
      for (const a of corridors) r[`${a.id}_p`] = a.offline ? null : m === 15 ? a.projection.in15Min : a.projection.in30Min
      return r
    }),
  ]

  return (
    <section className="overflow-hidden rounded-[10px] border border-line bg-surface">
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-2.5 sm:px-5">
        <TrendingUp size={15} strokeWidth={1.8} className="text-muted" />
        <h2 className="font-display text-[15px] font-semibold tracking-[-0.01em] text-ink">
          Short-term trend (+15 and +30 min)
        </h2>
        <span className="ml-auto text-[12px] text-muted">Simple trend estimate (not AI forecast)</span>
      </div>
      <div className="grid gap-4 p-4 md:grid-cols-[minmax(0,1fr)_310px]">
        <div className="h-[180px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={rows} margin={{ top: 16, right: 10, left: -14, bottom: 0 }}>
              <CartesianGrid stroke="#e3e9ef" vertical={false} />
              <XAxis dataKey="ts" tick={{ fontSize: 11, fill: '#7c8c88' }} tickLine={false} axisLine={{ stroke: '#d6dee6' }} />
              <YAxis tick={{ fontSize: 11, fill: '#7c8c88' }} tickLine={false} axisLine={false} width={42} />
              <ReferenceLine x={last} stroke="#284073" strokeDasharray="2 3" label={{ value: 'Now', position: 'top', fontSize: 11, fill: '#284073' }} />
              <Tooltip
                content={({ active, label }) => {
                  const r = active ? rows.find((x) => x.ts === label) : null
                  if (!r) return null
                  return (
                    <div className="rounded-[6px] border border-line-strong bg-white p-2.5 text-[12px]">
                      <div className="mb-1 font-semibold tnum text-ink">{label}</div>
                      {corridors.map((a) => (
                        <div key={a.id} className="flex items-center gap-2">
                          <span className="h-2 w-2 rounded-[2px]" style={{ background: colors[a.id] }} />
                          <span className="flex-1 text-ink-2">{a.name}</span>
                          <span className="font-semibold tnum text-ink">{fmt((r[a.id] ?? r[`${a.id}_p`]) as number | null)}</span>
                        </div>
                      ))}
                    </div>
                  )
                }}
              />
              {corridors.map((a) => [
                <Line key={a.id} dataKey={a.id} stroke={colors[a.id]} strokeWidth={2} dot={false} isAnimationActive={false} />,
                <Line key={`${a.id}_p`} dataKey={`${a.id}_p`} stroke={colors[a.id]} strokeWidth={2} strokeDasharray="5 4" dot={{ r: 2.5, fill: '#fff', strokeWidth: 1.5 }} connectNulls isAnimationActive={false} />,
              ])}
            </LineChart>
          </ResponsiveContainer>
        </div>
        <table className="w-full self-start text-[12.5px]">
          <thead className="text-[11.5px] font-medium text-muted">
            <tr>
              <th className="pb-1.5 pr-2 text-left font-medium">Entrance</th>
              <th className="pb-1.5 pl-2.5 text-right font-medium whitespace-nowrap">Now</th>
              <th className="pb-1.5 pl-2.5 text-right font-medium whitespace-nowrap">+15m</th>
              <th className="pb-1.5 pl-2.5 text-right font-medium whitespace-nowrap">+30m</th>
            </tr>
          </thead>
          <tbody>
            {corridors.map((a) => (
              <tr key={a.id} className="border-t border-line">
                <td className="max-w-[165px] py-1.5 pr-2">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 shrink-0 rounded-[2px]" style={{ background: colors[a.id] }} />
                    <span className="truncate font-medium text-ink-2">{a.name}</span>
                  </span>
                </td>
                <td className="py-1.5 pl-2.5 text-right tnum whitespace-nowrap">{a.offline ? '—' : fmt(a.latestCount)}</td>
                <td className={`py-1.5 pl-2.5 text-right font-semibold tnum whitespace-nowrap ${a.projection.willTriggerNextInterval ? 'text-warn-ink' : ''}`}>
                  {a.offline ? '—' : fmt(a.projection.in15Min)}
                </td>
                <td className="py-1.5 pl-2.5 text-right tnum text-muted whitespace-nowrap">{a.offline ? '—' : fmt(a.projection.in30Min)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
