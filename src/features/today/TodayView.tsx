import { useState } from 'react'
import { Info } from 'lucide-react'
import useTodayData from '../../hooks/useTodayData'
import KeskustoriMap, { MapLegend } from '../../components/map/KeskustoriMap'
import SourceTag from '../../components/ui/SourceTag'
import PageHeader, { ProvenancePill } from '../../components/ui/PageHeader'
import AccessibilityComfortCard from '../../components/ui/AccessibilityComfortCard'
import MicroClimatePanel from '../../components/ui/MicroClimatePanel'
import ReplayStrip from './ReplayStrip'
import KpiRow from './KpiRow'
import AlertsPanel from './AlertsPanel'
import ActivityChart from './ActivityChart'
import { formatDate, isCorridor } from '../../lib/format'

export default function TodayView({ reloadKey = 0 }: { reloadKey?: number }) {
  const { timeline, series, index, setIndex, current, loading, error, cache, version, alertAction } = useTodayData(reloadKey)
  const [focus, setFocus] = useState<string | null>(null)
  const [hover, setHover] = useState<string | null>(null)

  if (error && !current) return <div className="rounded-xl border border-danger/30 bg-danger-soft p-6 text-danger">{error}</div>
  if (!timeline || index === null || !current) return <Skeleton />

  // Daily max per corridor (+30 % headroom) → relative flow level; only unusual peaks reach red.
  const maxRef: Record<string, number> = {}
  if (series) {
    for (const a of series.areas) {
      for (const c of a.counts) {
        if (c !== null) maxRef[a.id] = Math.max(maxRef[a.id] ?? 0, c * 1.3)
      }
    }
  } else {
    for (const d of cache.values()) for (const a of d.areas.filter(isCorridor)) maxRef[a.id] = Math.max(maxRef[a.id] ?? 0, a.latestCount * 1.3)
  }
  const prevTotal = index > 0 ? timeline.slots[index - 1]?.totalPeoplePer15Min : undefined
  const date = formatDate(timeline.slots[index]?.bucketIso)
  const openCount = current.alerts.filter((a) => !a.resolved).length

  return (
    <div className="space-y-3">
      <PageHeader crumb="Today's Data" pill={<ProvenancePill>{current.sourceLabel}{date ? ` · ${date}` : ''}</ProvenancePill>} />
      <ReplayStrip timeline={timeline} index={index} onChange={setIndex} loading={loading} />
      <KpiRow data={current} previousTotal={prevTotal} />

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="rounded-xl border border-line bg-surface p-2.5 shadow-card">
          <div className="flex items-center gap-2 px-1.5 pb-2">
            <h2 className="font-display text-[14px] font-semibold">Keskustori · schematic twin</h2>
            <SourceTag source="real" />
            <SourceTag source="modelled" />
            <span className="ml-auto hidden text-[11px] text-faint md:block">Hover or click a corridor for details</span>
          </div>
          <div className="overflow-hidden rounded-lg border border-line bg-[#f9f8f4]">
            <KeskustoriMap
              areas={current.areas}
              alerts={current.alerts}
              weather={current.weather}
              transit={current.transit}
              focusedAreaId={hover ?? focus}
              onFocusArea={setFocus}
              maxRef={Object.keys(maxRef).length ? maxRef : undefined}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 px-1.5 pt-2">
            <MapLegend />
            <span className="flex items-center gap-1 text-[10.5px] text-faint">
              <Info size={11} /> Illustrative schematic. Not a navigational or safety map.
            </span>
          </div>
        </section>

        <section className="flex min-h-0 flex-col rounded-xl border border-line bg-surface shadow-card lg:max-h-[calc(100vh-15rem)] lg:min-h-[420px]">
          <div className="flex items-center gap-2 border-b border-line px-3.5 py-2.5">
            <h2 className="font-display text-[14px] font-semibold">Staff attention</h2>
            <span className="rounded-full bg-canvas px-1.5 text-[11px] font-semibold tnum text-muted">{openCount}</span>
            <span className="ml-auto">
              <SourceTag source="modelled" />
            </span>
          </div>
          <div className="scroll-thin flex-1 overflow-y-auto p-3">
            <AlertsPanel alerts={current.alerts} advisories={current.advisories} onAction={alertAction} focusedAreaId={focus} onHover={setHover} />
          </div>
        </section>
      </div>

      {(current.accessibility || current.transit || (current.weatherStations?.length ?? 0) > 0) && (
        <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
          {current.accessibility && <AccessibilityComfortCard summary={current.accessibility} />}
          {(current.transit || (current.weatherStations?.length ?? 0) > 0) && (
            <MicroClimatePanel transit={current.transit} weatherStations={current.weatherStations} />
          )}
        </div>
      )}

      <ActivityChart timeline={timeline} series={series} cache={cache} version={version} current={current} onSelect={setIndex} />
      <p className="text-[10.5px] text-faint">Readings are sensor counts per corridor per 15 minutes, not unique visitors. Rule: {current.rule}</p>
    </div>
  )
}

function Skeleton() {
  return (
    <div className="space-y-3">
      {[32, 52, 64, 520].map((h, i) => (
        <div key={i} className="animate-shimmer rounded-xl border border-line bg-surface" style={{ height: h }} />
      ))}
    </div>
  )
}
