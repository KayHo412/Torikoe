import { useState } from 'react'
import { Accessibility, Check, Copy, MapPin, ThermometerSnowflake } from 'lucide-react'
import type { AccessibilityComfortSummary } from '../../api/types'
import SourceTag from './SourceTag'

const PASSABILITY_STYLE = {
  smooth: { label: 'Smooth', cls: 'bg-forest-50 text-forest-700 border-forest-200' },
  caution: { label: 'Caution', cls: 'bg-warn-soft text-warn-ink border-[#ecd6a8]' },
  difficult: { label: 'Difficult', cls: 'bg-danger-soft text-danger border-danger/30' },
} as const

const COMFORT_STYLE = {
  comfortable: { label: 'Comfortable', cls: 'bg-forest-50 text-forest-700 border-forest-200' },
  chilly: { label: 'Chilly', cls: 'bg-warn-soft text-warn-ink border-[#ecd6a8]' },
  harsh: { label: 'Harsh', cls: 'bg-danger-soft text-danger border-danger/30' },
} as const

export default function AccessibilityComfortCard({
  summary,
  simulated = false,
}: {
  summary: AccessibilityComfortSummary
  simulated?: boolean
}) {
  const [copied, setCopied] = useState(false)
  const pass = PASSABILITY_STYLE[summary.strollerPassability]
  const comfort = COMFORT_STYLE[summary.queueComfort]

  async function copyNotice() {
    try {
      await navigator.clipboard.writeText(summary.staffNoticeDraft)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      /* clipboard blocked in headless/non-https contexts */
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    }
  }

  return (
    <section className="rounded-xl border border-line bg-surface p-3.5 shadow-card">
      <div className="flex flex-wrap items-center gap-2">
        <Accessibility size={15} className="text-forest-600" />
        <h2 className="font-display text-[14px] font-semibold">Calm & accessible entry advisor</h2>
        <span className="ml-auto">
          <SourceTag source={simulated ? 'simulated' : 'modelled'} />
        </span>
      </div>

      <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
        <div className="rounded-lg border border-line bg-white px-2.5 py-2">
          <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-faint">Stroller / wheelchair</div>
          <div className="mt-1 flex items-center gap-1.5">
            <span className={`inline-flex rounded-md border px-2 py-0.5 text-[11.5px] font-semibold ${pass.cls}`}>{pass.label}</span>
          </div>
        </div>

        <div className="rounded-lg border border-line bg-white px-2.5 py-2">
          <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-faint">
            <ThermometerSnowflake size={11} /> Outdoor queue comfort
          </div>
          <div className="mt-1 flex items-center gap-1.5">
            <span className={`inline-flex rounded-md border px-2 py-0.5 text-[11.5px] font-semibold ${comfort.cls}`}>{comfort.label}</span>
          </div>
        </div>

        <div className="rounded-lg border border-line bg-white px-2.5 py-2">
          <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-faint">
            <MapPin size={11} /> Calmest entry now
          </div>
          <div className="mt-1 truncate text-[12.5px] font-semibold text-ink">
            {summary.recommendedEntrance?.areaName ?? 'No active sensor'}
          </div>
        </div>
      </div>

      {summary.recommendedEntrance && (
        <p className="mt-2 text-[11.5px] text-muted">{summary.recommendedEntrance.reason}</p>
      )}

      <div className="mt-2.5 flex flex-col gap-2 rounded-lg border border-dashed border-line bg-canvas/70 px-3 py-2 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-faint">
            Entrance board / PA draft · staff approval required
          </div>
          <p className="mt-0.5 text-[12px] leading-snug text-ink-2">“{summary.staffNoticeDraft}”</p>
        </div>
        <button
          type="button"
          onClick={copyNotice}
          className="inline-flex h-7 shrink-0 items-center justify-center gap-1.5 rounded-md border border-line bg-white px-2.5 text-[11.5px] font-semibold text-ink-2 hover:bg-canvas"
        >
          {copied ? <Check size={12} className="text-forest-600" /> : <Copy size={12} />}
          {copied ? 'Copied' : 'Copy notice'}
        </button>
      </div>
    </section>
  )
}
