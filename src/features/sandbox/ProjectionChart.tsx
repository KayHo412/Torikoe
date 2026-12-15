import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { EvaluatedArea } from '../../api/types'
import { addMinutes, corridorColors, fmt, isCorridor } from '../../lib/format'
import SourceTag from '../../components/ui/SourceTag'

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
    <section className="rounded-xl border border-line bg-surface p-4 shadow-card">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <h2 className="font-display text-[14px] font-semibold">15- & 30-min trend projection</h2>
        <SourceTag source="modelled" />
        <span className="text-[11px] text-muted">Transparent damped-linear trend heuristic, not ML.</span>
      </div>
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_310px]">
        <div className="h-[180px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={rows} margin={{ top: 16, right: 10, left: -14, bottom: 0 }}>
              <CartesianGrid stroke="#eeebe4" vertical={false} />
              <XAxis dataKey="ts" tick={{ fontSize: 10.5, fill: '#9a9f9b' }} tickLine={false} axisLine={{ stroke: '#e6e3dc' }} />
              <YAxis tick={{ fontSize: 10.5, fill: '#9a9f9b' }} tickLine={false} axisLine={false} width={42} />
              <ReferenceLine x={last} stroke="#4b5a8c" strokeDasharray="2 3" label={{ value: 'now', position: 'top', fontSize: 10, fill: '#4b5a8c' }} />
              <Tooltip
                content={({ active, label }) => {
                  const r = active ? rows.find((x) => x.ts === label) : null
                  if (!r) return null
                  return (
                    <div className="rounded-lg border border-line bg-white p-2.5 text-[11.5px] shadow-lift">
                      <div className="mb-1 font-semibold tnum">{label}</div>
                      {corridors.map((a) => (
                        <div key={a.id} className="flex items-center gap-2">
                          <span className="h-2 w-2 rounded-full" style={{ background: colors[a.id] }} />
                          <span className="flex-1">{a.name}</span>
                          <span className="font-semibold tnum">{fmt((r[a.id] ?? r[`${a.id}_p`]) as number | null)}</span>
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
        <table className="w-full self-start text-[12px]">
          <thead className="text-[10.5px] uppercase tracking-wide text-faint">
            <tr>
              <th className="pb-1.5 pr-2 text-left font-semibold">Corridor</th>
              <th className="pb-1.5 pl-2.5 text-right font-semibold whitespace-nowrap">Now</th>
              <th className="pb-1.5 pl-2.5 text-right font-semibold whitespace-nowrap">+15</th>
              <th className="pb-1.5 pl-2.5 text-right font-semibold whitespace-nowrap">+30</th>
            </tr>
          </thead>
          <tbody>
            {corridors.map((a) => (
              <tr key={a.id} className="border-t border-line">
                <td className="max-w-[165px] py-1.5 pr-2">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: colors[a.id] }} />
                    <span className="truncate">{a.name}</span>
                  </span>
                </td>
                {a.offline ? (
                  <td colSpan={3} className="py-1.5 pl-2.5 text-right text-[11px] font-semibold text-muted whitespace-nowrap">sensor offline</td>
                ) : (
                  <>
                    <td className="py-1.5 pl-2.5 text-right tnum whitespace-nowrap">{fmt(a.latestCount)}</td>
                    <td className={`py-1.5 pl-2.5 text-right font-semibold tnum whitespace-nowrap ${a.projection.willTriggerNextInterval ? 'text-warn-ink' : ''}`}>{fmt(a.projection.in15Min)}</td>
                    <td className="py-1.5 pl-2.5 text-right tnum text-muted whitespace-nowrap">{fmt(a.projection.in30Min)}</td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
