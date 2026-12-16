import type { ReactNode } from 'react'
import { AlertTriangle, Radio, Thermometer, Users } from 'lucide-react'
import type { DashboardResponse } from '../../api/types'
import { fmt, fmt1, isCorridor, pct } from '../../lib/format'

function Kpi({
  label,
  value,
  sub,
  tone,
  Icon,
}: {
  label: string
  value: ReactNode
  sub?: ReactNode
  tone?: 'warn' | 'danger'
  Icon: typeof Users
}) {
  return (
    <div className="flex min-w-0 flex-col justify-between bg-surface px-4 py-3 lg:px-5">
      <div className="flex items-center justify-between gap-2">
        <span className="truncate font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-muted">{label}</span>
        <Icon size={13} strokeWidth={1.75} className="shrink-0 text-faint" aria-hidden />
      </div>
      <div className="mt-1.5 flex items-baseline gap-2">
        <span
          className={`font-display text-[22px] leading-none font-semibold tracking-tight tnum ${
            tone === 'danger' ? 'text-danger' : tone === 'warn' ? 'text-warn-ink' : 'text-ink'
          }`}
        >
          {value}
        </span>
        {sub && <span className="truncate text-[11px] text-muted">{sub}</span>}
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
    <div className="grid grid-cols-2 divide-x divide-y divide-line border-b border-line bg-surface lg:grid-cols-4 lg:divide-y-0">
      <Kpi
        Icon={Users}
        label="Pedestrians · 15 min"
        value={fmt(data.latestTotal)}
        sub={change !== null ? `${pct(change)} vs prev` : 'sensor counts'}
      />
      <Kpi
        Icon={Radio}
        label="Monitored corridors"
        value={corridors.length}
        sub={offline ? <span className="text-danger">{offline} offline</span> : 'all reporting'}
      />
      <Kpi
        Icon={AlertTriangle}
        label="Open alerts"
        value={openAlerts}
        tone={data.alerts.some((a) => !a.resolved && a.severity === 'high') ? 'danger' : openAlerts ? 'warn' : undefined}
        sub={`+ ${data.advisories.length} advisor${data.advisories.length === 1 ? 'y' : 'ies'}`}
      />
      <Kpi
        Icon={Thermometer}
        label={`Weather · ${w?.stationName ?? 'station'}`}
        value={`${fmt1(w?.temperatureC)}°C`}
        sub={w && w.temperatureC !== null ? `${fmt1(w.windSpeedMs)} m/s · feels ${fmt1(w.windChillC)}°` : 'unavailable'}
      />
    </div>
  )
}
