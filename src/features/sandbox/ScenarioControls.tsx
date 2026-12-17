import { RotateCcw, Thermometer, Users, Wind } from 'lucide-react'
import type { AreaOverride, EvaluatedArea, WeatherOverride } from '../../api/types'
import { fmt1 } from '../../lib/format'

function Range({ value, min, max, step, onChange, label }: { value: number; min: number; max: number; step: number; onChange: (v: number) => void; label: string }) {
  return (
    <input
      type="range"
      aria-label={label}
      className="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      style={{ ['--range-pct' as string]: `${((value - min) / (max - min)) * 100}%` }}
    />
  )
}

export default function ScenarioControls({
  corridors,
  areaOverrides,
  onAreaOverride,
  weatherOverrides,
  onWeather,
  onReset,
  focused,
  onFocus,
}: {
  corridors: EvaluatedArea[]
  areaOverrides: Record<string, AreaOverride>
  onAreaOverride: (id: string, o: AreaOverride) => void
  weatherOverrides: WeatherOverride
  onWeather: (w: WeatherOverride) => void
  onReset: () => void
  focused: string | null
  onFocus: (id: string) => void
}) {
  const temp = weatherOverrides.temperatureC ?? -4
  const wind = weatherOverrides.windSpeedMs ?? 2
  const harshWeather = temp <= -10 || wind >= 8

  return (
    <div className="divide-y divide-line">
      <div className="px-4 py-3.5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-1.5 text-[12.5px] font-semibold leading-none text-ink">
            <Users size={13} className="text-sim" /> Entrances
          </h3>
          <span className="text-[11px] font-medium leading-none text-muted tnum">0–300 / 15m</span>
        </div>
        <div className="space-y-3">
          {corridors.map((c) => {
            const o = areaOverrides[c.id] ?? {}
            const isOffline = Boolean(o.forceOffline)
            const count = isOffline ? 0 : (o.targetCount ?? c.latestCount ?? 80)
            const isHigh = !isOffline && (count >= 140 || (count >= 100 && harshWeather))
            const isMedium = !isOffline && !isHigh && count >= 100
            return (
              <div
                key={c.id}
                onMouseEnter={() => onFocus(c.id)}
                className={`transition-opacity ${isOffline ? 'opacity-60' : ''}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`truncate text-[12.5px] leading-none ${focused === c.id ? 'font-semibold text-ink' : 'font-medium text-ink-2'}`}>
                    {c.name.replace(' Entrance', '')}
                  </span>
                  <div className="flex shrink-0 items-center gap-2.5">
                    <span
                      className={`w-7 text-right text-[12.5px] font-semibold leading-none tnum ${
                        isHigh ? 'text-danger' : isMedium ? 'text-warn-ink' : 'text-ink'
                      }`}
                    >
                      {isOffline ? '—' : count}
                    </span>
                    <label className="flex cursor-pointer items-center gap-1 text-[11px] leading-none text-muted">
                      <input
                        type="checkbox"
                        checked={isOffline}
                        onChange={(e) => onAreaOverride(c.id, { ...o, targetCount: count || 80, forceOffline: e.target.checked })}
                        className="h-3.5 w-3.5 accent-[#b33228]"
                      />
                      Offline
                    </label>
                  </div>
                </div>
                <div className="mt-1 flex h-5 items-center">
                  <Range
                    label={`${c.name} pedestrian count`}
                    min={0}
                    max={300}
                    step={5}
                    value={count}
                    onChange={(v) => onAreaOverride(c.id, { ...o, targetCount: v, forceOffline: false })}
                  />
                </div>
              </div>
            )
          })}
        </div>
      </div>

      <div className="space-y-3.5 px-4 py-3.5">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[12.5px] font-medium leading-none text-ink-2">
              <Thermometer size={13} className="text-sim" /> Temperature
            </span>
            <span className="text-[12.5px] font-semibold leading-none tnum text-sim-ink">{fmt1(temp)} °C</span>
          </div>
          <div className="mt-1 flex h-5 items-center">
            <Range label="Temperature" min={-25} max={5} step={0.5} value={temp} onChange={(v) => onWeather({ ...weatherOverrides, temperatureC: v })} />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[12.5px] font-medium leading-none text-ink-2">
              <Wind size={13} className="text-sim" /> Wind speed
            </span>
            <span className="text-[12.5px] font-semibold leading-none tnum text-sim-ink">{fmt1(wind)} m/s</span>
          </div>
          <div className="mt-1 flex h-5 items-center">
            <Range label="Wind speed" min={0} max={15} step={0.5} value={wind} onChange={(v) => onWeather({ ...weatherOverrides, windSpeedMs: v })} />
          </div>
        </div>
      </div>

      <div className="px-4 py-3">
        <button
          type="button"
          onClick={onReset}
          className="flex h-8 w-full items-center justify-center gap-1.5 rounded-[6px] border border-line-strong bg-surface text-[12.5px] font-medium text-ink-2 transition-colors hover:bg-canvas hover:text-ink"
        >
          <RotateCcw size={13} /> Reset to calm
        </button>
      </div>
    </div>
  )
}
