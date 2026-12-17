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
        <div className="text-[11.5px] font-medium leading-none text-muted">Simulated crowd (15 min)</div>
        <div className="mt-1.5 flex items-baseline gap-2">
          <span className="font-display text-[22px] font-bold leading-none tracking-[-0.02em] tnum text-ink">{fmt(total)}</span>
          <span className="text-[11.5px] leading-none text-muted">across 4 entrances</span>
        </div>
      </div>
      <div className="flex flex-col justify-center px-4 py-2.5">
        <div className="text-[11.5px] font-medium leading-none text-muted">Alerts</div>
        <div className="mt-1.5 flex items-baseline gap-2">
          <span className={`font-display text-[22px] font-bold leading-none tracking-[-0.02em] tnum ${alertCount > 0 ? 'text-warn-ink' : 'text-ink'}`}>
            {alertCount}
          </span>
          <span className="text-[11.5px] leading-none text-muted">
            {advisoryCount} weather note{advisoryCount === 1 ? '' : 's'}
          </span>
        </div>
      </div>
      <div className="flex flex-col justify-center px-4 py-2.5">
        <div className="text-[11.5px] font-medium leading-none text-muted">Feels like</div>
        <div className="mt-1.5 flex items-baseline gap-2">
          <span className={`font-display text-[22px] font-bold leading-none tracking-[-0.02em] tnum ${(windChillC ?? 0) <= -15 ? 'text-danger' : 'text-ink'}`}>
            {fmt1(windChillC)}°C
          </span>
          <span className="truncate text-[11.5px] leading-none text-muted tnum">
            {fmt1(temperatureC)}°C, {fmt1(windSpeedMs)} m/s
          </span>
        </div>
      </div>
    </div>
  )
}
