import { useState } from 'react'
import { Bell, Layers } from 'lucide-react'
import useTodayData from '../../hooks/useTodayData'
import KeskustoriMap, { MapLegend } from '../../components/map/KeskustoriMap'
import AccessibilityComfortCard from '../../components/ui/AccessibilityComfortCard'
import ReplayStrip from './ReplayStrip'
import KpiRow from './KpiRow'
import AlertsPanel from './AlertsPanel'
import ActivityChart from './ActivityChart'
import { formatDate, isCorridor } from '../../lib/format'

export default function TodayView({ reloadKey = 0 }: { reloadKey?: number }) {
  const { selectDate, timeline, series, index, setIndex, current, loading, error, cache, version, alertAction, clearIncidents } = useTodayData(reloadKey)
  const [focus, setFocus] = useState<string | null>(null)
  const [hover, setHover] = useState<string | null>(null)
  const [openBoxes, setOpenBoxes] = useState<string[]>([])

  if (error && !current) return <div className="border-b border-danger/30 bg-danger-soft p-5 text-[13px] text-danger">{error}</div>
  if (!timeline || index === null || !current) return <Skeleton />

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
  const corridorIds = current.areas.filter(isCorridor).map((a) => a.id)
  const visibleBoxes = openBoxes.filter((id) => corridorIds.includes(id))
  const allBoxesOpen = corridorIds.length > 0 && visibleBoxes.length === corridorIds.length

  const toggleBox = (id: string) =>
    setOpenBoxes((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]))

  return (
    <div className="bg-surface">
      <ReplayStrip
        timeline={timeline}
        index={index}
        onChange={setIndex}
        onSelectDate={selectDate}
        loading={loading}
        dateLabel={date}
      />
      <KpiRow data={current} previousTotal={prevTotal} />

      <div className="grid grid-cols-1 divide-y divide-line border-b border-line lg:grid-cols-[minmax(0,1fr)_360px] lg:divide-x lg:divide-y-0">
        <section className="flex flex-col">
          <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-2 sm:px-5">
            <div className="flex items-center gap-2.5">
              <h1 className="font-display text-[13px] font-semibold leading-none text-ink">Keskustori</h1>
              <span className="hidden text-[11px] leading-none text-faint sm:inline">Hover a lane to preview · click circle to pin</span>
            </div>
            <button
              type="button"
              onClick={() => setOpenBoxes(allBoxesOpen ? [] : corridorIds)}
              aria-pressed={allBoxesOpen}
              className={`hidden h-7 items-center gap-1.5 border px-2.5 font-mono text-[10.5px] font-medium leading-none transition-colors active:translate-y-px sm:inline-flex ${
                visibleBoxes.length > 0
                  ? 'border-forest-600/40 bg-forest-50 text-forest-700'
                  : 'border-line bg-surface text-muted hover:border-line-strong hover:text-ink'
              }`}
            >
              <Layers size={11} />
              {allBoxesOpen ? 'Hide all' : `Boxes: ${visibleBoxes.length}/${corridorIds.length}`}
            </button>
          </div>
          <div className="bg-[#f9f8f4]">
            <KeskustoriMap
              areas={current.areas}
              alerts={current.alerts}
              weather={current.weather}
              focusedAreaId={hover ?? focus}
              onFocusArea={setFocus}
              openAreaIds={visibleBoxes}
              onToggleArea={toggleBox}
              maxRef={Object.keys(maxRef).length ? maxRef : undefined}
            />
          </div>
          <div className="border-t border-line px-4 py-2 sm:px-5">
            <MapLegend />
          </div>
        </section>

        <section className="flex min-h-0 flex-col lg:max-h-[680px]">
          <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
            <div className="flex items-center gap-2">
              <Bell size={13} strokeWidth={1.75} className="text-muted" />
              <h2 className="font-display text-[13px] font-semibold">Staff attention</h2>
            </div>
            <span className="font-mono text-[11px] font-semibold tnum text-muted">{openCount} open</span>
          </div>
          <div className="scroll-thin flex-1 overflow-y-auto">
            <AlertsPanel
              alerts={current.alerts}
              advisories={current.advisories}
              onAction={alertAction}
              onClearHistory={clearIncidents}
              focusedAreaId={focus}
              onHover={setHover}
            />
          </div>
        </section>
      </div>

      {current.accessibility && (
        <div className="border-b border-line">
          <AccessibilityComfortCard summary={current.accessibility} weather={current.weather} />
        </div>
      )}

      <ActivityChart timeline={timeline} series={series} cache={cache} version={version} current={current} onSelect={setIndex} />

      <footer className="border-t border-line bg-canvas/50 px-4 py-2 text-[11px] text-faint sm:px-5">
        Sensor counts per entrance per 15 min (not unique visitors). {current.rule}
      </footer>
    </div>
  )
}

function Skeleton() {
  return (
    <div className="divide-y divide-line bg-surface">
      {[48, 68, 480].map((h, i) => (
        <div key={i} className="animate-shimmer bg-canvas/40" style={{ height: h }} />
      ))}
    </div>
  )
}
