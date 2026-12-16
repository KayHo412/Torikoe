import { useState } from 'react'
import { Bus, ChevronDown, Compass, RotateCcw, Thermometer, TramFront, Users, Wind } from 'lucide-react'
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
import SourceTag from '../../components/ui/SourceTag'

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
  simWindChill,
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
  simWindChill: number | null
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
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11.5px] text-muted">Start from real data at</span>
        <select value={baseTimestamp} onChange={(e) => onBaseTimestamp(e.target.value)} className="rounded-md border border-line bg-white px-2 py-1 text-[12.5px] font-semibold tnum">
          {timestamps.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <h3 className="flex items-center gap-1.5 text-[12px] font-semibold">
            <Users size={13} className="text-sim" /> Corridor pedestrians
          </h3>
          <span className="text-[10px] text-faint">−50 … +150 / 15 min</span>
        </div>
        <div className="space-y-1.5">
          {corridors.map((c) => {
            const o = areaOverrides[c.id] ?? {}
            const d = o.deltaPeople ?? 0
            return (
              <div
                key={c.id}
                onMouseEnter={() => onFocus(c.id)}
                className={`rounded-lg border px-2.5 py-1.5 transition-colors ${focused === c.id ? 'border-sim/40 bg-sim-soft/60' : 'border-line bg-white'} ${o.forceOffline ? 'opacity-70' : ''}`}
              >
                <div className="flex items-center gap-2">
                  <span className="flex-1 truncate text-[12px] font-medium text-ink-2">{c.name}</span>
                  <span className={`text-[12px] font-semibold tnum ${d ? 'text-sim-ink' : 'text-faint'}`}>{signed(d)}</span>
                  <label className="flex items-center gap-1 text-[10.5px] font-medium text-muted">
                    <input
                      type="checkbox"
                      checked={!!o.forceOffline}
                      onChange={(e) => onAreaOverride(c.id, { ...o, forceOffline: e.target.checked })}
                      className="h-3 w-3 accent-[#b23a32]"
                    />
                    Offline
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

      <div className="space-y-2.5 rounded-lg border border-line bg-white p-2.5">
        <div className="flex items-center gap-2">
          <Thermometer size={13} className="text-sim" />
          <span className="flex-1 text-[12px] font-semibold">Temperature</span>
          <span className="text-[12.5px] font-semibold tnum text-sim-ink">{fmt1(temp)} °C</span>
        </div>
        <Range label="Temperature" min={-25} max={5} step={0.5} value={temp} onChange={(v) => onWeather({ ...weatherOverrides, temperatureC: v })} />
        <div className="flex items-center gap-2 pt-1">
          <Wind size={13} className="text-sim" />
          <span className="flex-1 text-[12px] font-semibold">Wind speed</span>
          <span className="text-[12.5px] font-semibold tnum text-sim-ink">{fmt1(wind)} m/s</span>
        </div>
        <Range label="Wind speed" min={0} max={15} step={0.5} value={wind} onChange={(v) => onWeather({ ...weatherOverrides, windSpeedMs: v })} />
        <div className="flex items-center justify-between gap-2 rounded-md bg-canvas px-2.5 py-2">
          <div className="min-w-0">
            <div className="whitespace-nowrap text-[11px] font-medium text-muted">Wind chill</div>
            <div className="mt-0.5">
              <SourceTag source="modelled" />
            </div>
          </div>
          <span className="shrink-0 whitespace-nowrap font-display text-[15px] font-semibold tnum">{fmt1(simWindChill)} °C</span>
        </div>
      </div>

      <div className="rounded-lg border border-line bg-white p-2.5">
        <button
          type="button"
          onClick={() => setShowExtended((v) => !v)}
          className="flex w-full items-center gap-1.5 text-left text-[12px] font-semibold text-ink"
          aria-expanded={showExtended}
        >
          <Bus size={13} className="text-sim" />
          <span className="flex-1">Transit & micro-climate</span>
          <ChevronDown size={13} className={`text-muted transition-transform ${showExtended ? 'rotate-180' : ''}`} />
        </button>
        {showExtended && (
          <div className="mt-2.5 space-y-2.5 border-t border-line pt-2.5">
            <div>
              <div className="flex items-center gap-1.5">
                <Bus size={12} className="text-sim" />
                <span className="flex-1 text-[11.5px] font-medium text-ink-2">Keskustori buses</span>
                <span className="text-[12px] font-semibold tnum text-sim-ink">{buses} /15m</span>
              </div>
              <Range label="Buses per 15 min" min={0} max={18} step={1} value={buses} onChange={(v) => onTransit({ ...transitOverrides, busesPer15Min: v })} />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <TramFront size={12} className="text-sim" />
                <span className="flex-1 text-[11.5px] font-medium text-ink-2">Ratikka trams</span>
                <span className="text-[12px] font-semibold tnum text-sim-ink">{trams} /15m</span>
              </div>
              <Range label="Trams per 15 min" min={0} max={8} step={1} value={trams} onChange={(v) => onTransit({ ...transitOverrides, tramsPer15Min: v })} />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <Compass size={12} className="text-sim" />
                <span className="flex-1 text-[11.5px] font-medium text-ink-2">Cross-square wind spread</span>
                <span className="text-[12px] font-semibold tnum text-sim-ink">{fmt1(windSpread)} m/s</span>
              </div>
              <Range label="Cross-square wind spread" min={0} max={6} step={0.5} value={windSpread} onChange={(v) => onMicroClimate({ exposedWindDeltaMs: v })} />
            </div>
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={onReset}
        className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-line bg-white py-2 text-[12.5px] font-semibold text-ink-2 hover:bg-canvas"
      >
        <RotateCcw size={13} /> Reset to baseline
      </button>
      <p className="text-[10.5px] leading-snug text-faint">Simulated conditions only. Real sensor data is never modified.</p>
    </div>
  )
}
