import { Bus, Car, Compass, TramFront, Wind } from 'lucide-react'
import type { TransitSnapshot, WeatherStationReading } from '../../api/types'
import { fmt1 } from '../../lib/format'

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
    <section className="flex flex-col gap-3 px-4 py-3.5 sm:px-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Compass size={14} strokeWidth={1.75} className="text-muted" />
          <h2 className="font-display text-[13px] font-semibold tracking-tight text-ink">Transit & weather stations</h2>
        </div>
        {transit?.surgeDetected && (
          <span className="font-mono text-[10.5px] font-semibold text-warn-ink">
            Transit wave · ~{transit.estimatedWaveEtaMin ?? 10} min
          </span>
        )}
      </div>

      {/* Borderless 2-column open layout */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-[180px_minmax(0,1fr)]">
        {/* Keskustori D Transit */}
        <div>
          <div className="text-[11px] text-muted">Keskustori D · /15 min</div>
          <dl className="mt-2 space-y-1.5 text-[12px]">
            <div className="flex items-center justify-between border-b border-line pb-1">
              <dt className="flex items-center gap-1.5 text-ink-2">
                <Bus size={12} className="text-muted" /> Buses
              </dt>
              <dd className="font-mono font-semibold tnum text-ink">{transit?.busesPer15Min ?? '—'}</dd>
            </div>
            <div className="flex items-center justify-between border-b border-line pb-1">
              <dt className="flex items-center gap-1.5 text-ink-2">
                <TramFront size={12} className="text-muted" /> Ratikka
              </dt>
              <dd className="font-mono font-semibold tnum text-ink">{transit?.tramsPer15Min ?? '—'}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="flex items-center gap-1.5 text-ink-2">
                <Car size={12} className="text-muted" /> Cars
              </dt>
              <dd className="font-mono font-semibold tnum text-ink">{transit?.carsPer15Min ?? '—'}</dd>
            </div>
          </dl>
          {transit?.busesPer15Min === null && transit.source === 'reality-twin-csv' && (
            <p className="mt-1.5 text-[10.5px] text-faint">Bus CSV starts 18:15 EET.</p>
          )}
        </div>

        {/* Sensorihubi Micro-Climate */}
        <div className="min-w-0">
          <div className="flex items-center justify-between gap-2 text-[11px] text-muted">
            <span>Sensorihubi stations</span>
            {windSpread !== null && windSpread >= 2.5 && (
              <span className="font-mono text-[10.5px] font-semibold text-warn-ink">{windSpread} m/s spread</span>
            )}
          </div>
          <div className="mt-2 divide-y divide-line">
            {weatherStations.map((st) => (
              <div key={st.stationId} className="flex items-center justify-between gap-3 py-1.5 first:pt-0 last:pb-0 text-[12px]">
                <div className="min-w-0">
                  <span className="font-medium text-ink">{st.stationName}</span>
                  <span className="ml-1.5 text-[11px] text-muted">{st.zone}</span>
                </div>
                <div className="flex shrink-0 items-center gap-2.5 whitespace-nowrap font-mono text-[11.5px] tnum text-ink-2">
                  <span>{fmt1(st.temperatureC)} °C</span>
                  <span className="flex items-center gap-1">
                    <Wind size={11} className="text-muted" />
                    {fmt1(st.windSpeedMs)} m/s
                  </span>
                </div>
              </div>
            ))}
          </div>
          {weatherStations.length <= 1 && !simulated && (
            <p className="mt-1.5 text-[10.5px] text-faint">Add more Sensorihubi CSVs for live cross-square wind spread.</p>
          )}
        </div>
      </div>
    </section>
  )
}
