import type { ReactNode } from 'react'
import type { DashboardResponse } from '../../api/types'
import { fmt, fmt1, isCorridor, pct } from '../../lib/format'

function Kpi({
  label,
  value,
  sub,
  tone,
}: {
  label: string
  value: ReactNode
  sub?: ReactNode
  tone?: 'warn' | 'danger'
}) {
  return (
    <div className="flex min-w-0 flex-col justify-between px-4 py-2.5 sm:px-5">
      <span className="truncate text-[12px] font-medium text-muted">{label}</span>
      <div className="mt-1 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
        <span
          className={`font-display text-[26px] leading-none font-bold tracking-[-0.02em] tnum ${
            tone === 'danger' ? 'text-danger' : tone === 'warn' ? 'text-warn-ink' : 'text-ink'
          }`}
        >
          {value}
        </span>
        {sub && <span className="text-[12px] text-muted tnum sm:truncate">{sub}</span>}
      </div>
    </div>
  )
}

export default function KpiRow({ data, previousTotal }: { data: DashboardResponse; previousTotal?: number }) {
  const corridors = data.areas.filter(isCorridor)
  const offline = corridors.filter((a) => a.offline).length
  const openAlerts = data.alerts.filter((a) => !a.resolved && a.severity !== 'info').length
  const change = previousTotal ? ((data.latestTotal - previousTotal) / Math.max(previousTotal, 1)) * 100 : null
  const w = data.weather

  return (
    <div className="grid grid-cols-2 divide-x divide-y divide-line/80 rounded-[10px] border border-line bg-surface py-1 lg:grid-cols-4 lg:divide-y-0">
      <Kpi
        label="People (15 min)"
        value={fmt(data.latestTotal)}
        sub={change !== null ? `${pct(change)} vs prev` : 'sensor counts'}
      />
      <Kpi
        label="Reporting entrances"
        value={corridors.length}
        sub={offline ? <span className="text-danger">{offline} offline</span> : 'all reporting'}
      />
      <Kpi
        label="Open alerts"
        value={openAlerts}
        tone={data.alerts.some((a) => !a.resolved && a.severity === 'high') ? 'danger' : openAlerts ? 'warn' : undefined}
        sub={
          data.advisories.length > 0
            ? `${data.advisories.length} weather note${data.advisories.length === 1 ? '' : 's'}`
            : 'no weather notes'
        }
      />
      <Kpi
        label={w?.stationName ?? 'Weather station'}
        value={`${fmt1(w?.temperatureC)}°C`}
        sub={w && w.temperatureC !== null ? `${fmt1(w.windSpeedMs)} m/s, feels ${fmt1(w.windChillC)}°` : 'unavailable'}
      />
    </div>
  )
}
