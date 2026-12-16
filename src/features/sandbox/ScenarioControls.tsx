import { useState } from 'react'
import { Bus, ChevronDown, Clock, Compass, RotateCcw, Thermometer, TramFront, Users, Wind } from 'lucide-react'
import type {
  AreaOverride,
  EvaluatedArea,
  MicroClimateOverride,
  TransitOverride,
  TransitSnapshot,
  WeatherOverride,
  WeatherSnapshot,
} from '../../api/types'
import { fmt1, signed } from '../../lib/format'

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
  transitOverrides,
  onTransit,
  baselineTransit,
  microClimateOverrides,
  onMicroClimate,
  baselineWeather,
  onReset,
  baseTimestamp,
  timestamps,
  onBaseTimestamp,
  focused,
  onFocus,
}: {
  corridors: EvaluatedArea[]
  areaOverrides: Record<string, AreaOverride>
  onAreaOverride: (id: string, o: AreaOverride) => void
  weatherOverrides: WeatherOverride
  onWeather: (w: WeatherOverride) => void
  transitOverrides: TransitOverride
  onTransit: (t: TransitOverride) => void
  baselineTransit: TransitSnapshot | null
  microClimateOverrides: MicroClimateOverride
  onMicroClimate: (m: MicroClimateOverride) => void
  baselineWeather: WeatherSnapshot | null
  onReset: () => void
  baseTimestamp: string
  timestamps: string[]
  onBaseTimestamp: (ts: string) => void
  focused: string | null
  onFocus: (id: string) => void
}) {
  const [showExtended, setShowExtended] = useState(true)
  const temp = weatherOverrides.temperatureC ?? baselineWeather?.temperatureC ?? -8
  const wind = weatherOverrides.windSpeedMs ?? baselineWeather?.windSpeedMs ?? 4
  const buses = transitOverrides.busesPer15Min ?? baselineTransit?.busesPer15Min ?? 4
  const trams = transitOverrides.tramsPer15Min ?? baselineTransit?.tramsPer15Min ?? 2
  const windSpread = microClimateOverrides.exposedWindDeltaMs ?? 0

  return (
    <div className="divide-y divide-line">
      <div className="flex items-center justify-between gap-2 px-4 py-2.5">
        <span className="flex items-center gap-1.5 text-[11.5px] text-muted">
          <Clock size={12} strokeWidth={1.75} /> Base time
        </span>
        <select
          value={baseTimestamp}
          onChange={(e) => onBaseTimestamp(e.target.value)}
          className="border border-line-strong bg-surface px-2 py-0.5 font-mono text-[12px] font-semibold tnum text-ink"
        >
          {timestamps.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>

      {/* Entrances — open clean list, no nested border box */}
      <div className="px-4 py-3">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">
            <Users size={11} className="text-sim" /> Entrances
          </h3>
          <span className="font-mono text-[9.5px] text-faint">−50 … +150</span>
        </div>
        <div className="space-y-3">
          {corridors.map((c) => {
            const o = areaOverrides[c.id] ?? {}
            const d = o.deltaPeople ?? 0
            return (
              <div
                key={c.id}
                onMouseEnter={() => onFocus(c.id)}
                className={`transition-opacity ${o.forceOffline ? 'opacity-55' : ''}`}
              >
                <div className="flex items-center gap-2">
                  <span className={`flex-1 truncate text-[12px] ${focused === c.id ? 'font-semibold text-ink' : 'font-medium text-ink-2'}`}>
                    {c.name.replace(' Entrance', '')}
                  </span>
                  <span className={`font-mono text-[11.5px] font-semibold tnum ${d ? 'text-sim-ink' : 'text-faint'}`}>{signed(d)}</span>
                  <label className="flex cursor-pointer items-center gap-1 font-mono text-[10px] text-muted">
                    <input
                      type="checkbox"
                      checked={!!o.forceOffline}
                      onChange={(e) => onAreaOverride(c.id, { ...o, forceOffline: e.target.checked })}
                      className="h-3 w-3 accent-[#ad322a]"
                    />
                    Off
                  </label>
                </div>
                <div className="mt-1">
                  <Range label={`${c.name} pedestrian change`} min={-50} max={150} step={5} value={d} onChange={(v) => onAreaOverride(c.id, { ...o, deltaPeople: v })} />
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Weather */}
      <div className="space-y-3 px-4 py-3">
        <div>
          <div className="flex items-center gap-1.5">
            <Thermometer size={12} className="text-sim" />
            <span className="flex-1 text-[12px] font-medium text-ink-2">Temperature</span>
            <span className="font-mono text-[12px] font-semibold tnum text-sim-ink">{fmt1(temp)} °C</span>
          </div>
          <div className="mt-1">
            <Range label="Temperature" min={-25} max={5} step={0.5} value={temp} onChange={(v) => onWeather({ ...weatherOverrides, temperatureC: v })} />
          </div>
        </div>

        <div>
          <div className="flex items-center gap-1.5">
            <Wind size={12} className="text-sim" />
            <span className="flex-1 text-[12px] font-medium text-ink-2">Wind speed</span>
            <span className="font-mono text-[12px] font-semibold tnum text-sim-ink">{fmt1(wind)} m/s</span>
          </div>
          <div className="mt-1">
            <Range label="Wind speed" min={0} max={15} step={0.5} value={wind} onChange={(v) => onWeather({ ...weatherOverrides, windSpeedMs: v })} />
          </div>
        </div>
      </div>

      {/* Transit & micro-climate */}
      <div className="px-4 py-3">
        <button
          type="button"
          onClick={() => setShowExtended((v) => !v)}
          className="flex w-full items-center gap-1.5 text-left text-[11px] font-semibold uppercase tracking-[0.06em] text-muted"
          aria-expanded={showExtended}
        >
          <Bus size={11} className="text-sim" />
          <span className="flex-1">Transit & wind spread</span>
          <ChevronDown size={13} className={`text-muted transition-transform ${showExtended ? 'rotate-180' : ''}`} />
        </button>
        {showExtended && (
          <div className="mt-2.5 space-y-2.5">
            <div>
              <div className="flex items-center gap-1.5">
                <Bus size={11} className="text-muted" />
                <span className="flex-1 text-[11.5px] text-ink-2">Buses</span>
                <span className="font-mono text-[11.5px] font-semibold tnum text-sim-ink">{buses} /15m</span>
              </div>
              <div className="mt-1">
                <Range label="Buses per 15 min" min={0} max={18} step={1} value={buses} onChange={(v) => onTransit({ ...transitOverrides, busesPer15Min: v })} />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <TramFront size={11} className="text-muted" />
                <span className="flex-1 text-[11.5px] text-ink-2">Ratikka</span>
                <span className="font-mono text-[11.5px] font-semibold tnum text-sim-ink">{trams} /15m</span>
              </div>
              <div className="mt-1">
                <Range label="Trams per 15 min" min={0} max={8} step={1} value={trams} onChange={(v) => onTransit({ ...transitOverrides, tramsPer15Min: v })} />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <Compass size={11} className="text-muted" />
                <span className="flex-1 text-[11.5px] text-ink-2">Wind spread</span>
                <span className="font-mono text-[11.5px] font-semibold tnum text-sim-ink">{fmt1(windSpread)} m/s</span>
              </div>
              <div className="mt-1">
                <Range label="Cross-square wind spread" min={0} max={6} step={0.5} value={windSpread} onChange={(v) => onMicroClimate({ exposedWindDeltaMs: v })} />
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="px-4 py-3">
        <button
          type="button"
          onClick={onReset}
          className="flex h-7 w-full items-center justify-center gap-1.5 border border-line-strong bg-surface text-[12px] font-medium text-ink-2 transition-colors hover:bg-canvas hover:text-ink active:translate-y-px"
        >
          <RotateCcw size={12} /> Reset to baseline
        </button>
      </div>
    </div>
  )
}
