import type { ReactNode } from 'react'
import type { DashboardResponse } from '../../api/types'
import { fmt, fmt1, isCorridor, pct } from '../../lib/format'

function Kpi({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'warn' | 'danger' }) {
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-xl border border-line bg-surface px-3.5 py-2.5 shadow-card">
      <div className="min-w-0">
        <div className="truncate text-[11px] font-medium text-muted">{label}</div>
        <div className="mt-0.5 flex items-baseline gap-2">
          <span className={`font-display text-[20px] leading-none font-semibold tracking-tight tnum ${tone === 'danger' ? 'text-danger' : tone === 'warn' ? 'text-warn-ink' : ''}`}>{value}</span>
          {sub && <span className="truncate text-[11px] text-muted">{sub}</span>}
        </div>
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
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Kpi label="Pedestrians · latest 15 min" value={fmt(data.latestTotal)} sub={change !== null ? `${pct(change)} vs prev · sensor counts` : 'sensor counts'} />
      <Kpi label="Monitored corridors" value={corridors.length} sub={offline ? <span className="text-danger">{offline} offline</span> : 'all reporting'} />
      <Kpi
        label="Open alerts"
        value={openAlerts}
        tone={data.alerts.some((a) => !a.resolved && a.severity === 'high') ? 'danger' : openAlerts ? 'warn' : undefined}
        sub={`+ ${data.advisories.length} advisor${data.advisories.length === 1 ? 'y' : 'ies'}`}
      />
      <Kpi
        label={`Weather · ${w?.stationName ?? 'station'}`}
        value={`${fmt1(w?.temperatureC)}°C`}
        sub={w && w.temperatureC !== null ? `${fmt1(w.windSpeedMs)} m/s · feels ${fmt1(w.windChillC)}°` : 'unavailable'}
      />
    </div>
  )
}
