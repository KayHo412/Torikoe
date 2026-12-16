import { Bus, Car, Compass, TramFront, Wind } from 'lucide-react'
import type { TransitSnapshot, WeatherStationReading } from '../../api/types'
import { fmt1 } from '../../lib/format'
import SourceTag from './SourceTag'

export default function MicroClimatePanel({
  transit,
  weatherStations = [],
  simulated = false,
}: {
  transit?: TransitSnapshot | null
  weatherStations?: WeatherStationReading[]
  simulated?: boolean
}) {
  const windValues = weatherStations.map((s) => s.windSpeedMs).filter((w): w is number => w !== null)
  const windSpread =
    windValues.length >= 2 ? Number((Math.max(...windValues) - Math.min(...windValues)).toFixed(1)) : null

  return (
    <section className="rounded-xl border border-line bg-surface p-3.5 shadow-card">
      <div className="flex flex-wrap items-center gap-2">
        <Compass size={15} className="text-forest-600" />
        <h2 className="font-display text-[14px] font-semibold">Transit & micro-climate context</h2>
        <span className="ml-auto">
          <SourceTag source={simulated ? 'simulated' : 'real'} />
        </span>
      </div>

      <div className="mt-2.5 grid grid-cols-1 gap-2.5 md:grid-cols-2">
        {/* Keskustori D Transit (Buses, Trams, Cars) */}
        <div className="rounded-lg border border-line bg-white p-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-faint">Keskustori D roadway · /15 min</span>
            {transit?.surgeDetected ? (
              <span className="rounded bg-warn-soft px-1.5 py-0.5 text-[10px] font-semibold text-warn-ink">
                Wave ~{transit.estimatedWaveEtaMin ?? 10} min
              </span>
            ) : (
              <span className="text-[10.5px] text-muted">Steady</span>
            )}
          </div>
          <div className="mt-2 grid grid-cols-3 gap-2">
            <div className="rounded-md bg-canvas/80 px-2 py-1.5">
              <div className="flex items-center gap-1 text-[10.5px] text-muted">
                <Bus size={11} className="text-forest-600" /> Buses
              </div>
              <div className="mt-0.5 font-display text-[15px] font-semibold tnum text-ink">
                {transit?.busesPer15Min ?? '—'}
              </div>
            </div>
            <div className="rounded-md bg-canvas/80 px-2 py-1.5">
              <div className="flex items-center gap-1 text-[10.5px] text-muted">
                <TramFront size={11} className="text-forest-600" /> Trams
              </div>
              <div className="mt-0.5 font-display text-[15px] font-semibold tnum text-ink">
                {transit?.tramsPer15Min ?? '—'}
              </div>
            </div>
            <div className="rounded-md bg-canvas/80 px-2 py-1.5">
              <div className="flex items-center gap-1 text-[10.5px] text-muted">
                <Car size={11} className="text-muted" /> Cars
              </div>
              <div className="mt-0.5 font-display text-[15px] font-semibold tnum text-ink">
                {transit?.carsPer15Min ?? '—'}
              </div>
            </div>
          </div>
          {transit?.busesPer15Min === null && transit.source === 'reality-twin-csv' && (
            <p className="mt-1.5 text-[10.5px] text-faint">Bus CSV starts at 18:15 EET (trams & cars active all afternoon).</p>
          )}
        </div>

        {/* Sensorihubi Micro-Climate */}
        <div className="rounded-lg border border-line bg-white p-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-faint">Sensorihubi stations</span>
            {windSpread !== null && windSpread >= 2.5 ? (
              <span className="rounded bg-warn-soft px-1.5 py-0.5 text-[10px] font-semibold text-warn-ink">
                {windSpread} m/s spread
              </span>
            ) : (
              <span className="text-[10.5px] text-muted">
                {weatherStations.length} hub{weatherStations.length === 1 ? '' : 's'}
              </span>
            )}
          </div>
          <div className="mt-2 space-y-1.5">
            {weatherStations.map((st) => (
              <div key={st.stationId} className="flex items-center justify-between gap-2 rounded-md bg-canvas/80 px-2.5 py-1.5 text-[11.5px]">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold leading-tight text-ink">{st.stationName}</div>
                  <div className="truncate text-[10.5px] leading-tight text-muted">{st.zone}</div>
                </div>
                <div className="flex shrink-0 items-center gap-2 whitespace-nowrap font-mono text-[11px] tnum text-ink-2">
                  <span>{fmt1(st.temperatureC)} °C</span>
                  <span className="flex items-center gap-0.5">
                    <Wind size={10} className="text-forest-600" />
                    {fmt1(st.windSpeedMs)} m/s
                  </span>
                </div>
              </div>
            ))}
            {weatherStations.length <= 1 && !simulated && (
              <p className="text-[10.5px] text-faint">Drop extra Sensorihubi CSVs to compare sheltered vs. open-square wind live.</p>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
