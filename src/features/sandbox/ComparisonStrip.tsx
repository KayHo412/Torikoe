import { fmt, fmt1 } from '../../lib/format'

export default function ComparisonStrip({
  total,
  alertCount,
  advisoryCount,
  windChillC,
  temperatureC,
  windSpeedMs,
}: {
  total: number
  alertCount: number
  advisoryCount: number
  windChillC: number | null
  temperatureC: number | null
  windSpeedMs: number | null
}) {
  return (
    <div className="grid grid-cols-1 divide-y divide-line border-b border-line bg-surface sm:grid-cols-3 sm:divide-x sm:divide-y-0">
      <div className="flex flex-col justify-center px-4 py-2.5">
        <div className="font-mono text-[9.5px] font-medium uppercase leading-none tracking-[0.06em] text-muted">Crowd · 15m</div>
        <div className="mt-1.5 flex items-baseline gap-2">
          <span className="font-display text-[20px] font-semibold leading-none tnum text-ink">{fmt(total)}</span>
          <span className="text-[11px] leading-none text-muted">4 entrances</span>
        </div>
      </div>
      <div className="flex flex-col justify-center px-4 py-2.5">
        <div className="font-mono text-[9.5px] font-medium uppercase leading-none tracking-[0.06em] text-muted">Alerts</div>
        <div className="mt-1.5 flex items-baseline gap-2">
          <span className={`font-display text-[20px] font-semibold leading-none tnum ${alertCount > 0 ? 'text-warn-ink' : 'text-ink'}`}>
            {alertCount}
          </span>
          <span className="text-[11px] leading-none text-muted">
            {advisoryCount} advisor{advisoryCount === 1 ? 'y' : 'ies'}
          </span>
        </div>
      </div>
      <div className="flex flex-col justify-center px-4 py-2.5">
        <div className="font-mono text-[9.5px] font-medium uppercase leading-none tracking-[0.06em] text-muted">Feels like</div>
        <div className="mt-1.5 flex items-baseline gap-2">
          <span className={`font-display text-[20px] font-semibold leading-none tnum ${(windChillC ?? 0) <= -15 ? 'text-danger' : 'text-ink'}`}>
            {fmt1(windChillC)}°C
          </span>
          <span className="truncate text-[11px] leading-none text-muted tnum">
            {fmt1(temperatureC)}°C · {fmt1(windSpeedMs)} m/s
          </span>
        </div>
      </div>
    </div>
  )
}
