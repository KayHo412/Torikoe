import { useState } from 'react'
import { Accessibility, Check, Copy, MapPin, ThermometerSnowflake } from 'lucide-react'
import type { AccessibilityComfortSummary } from '../../api/types'

const PASSABILITY_STYLE = {
  smooth: { label: 'Smooth', cls: 'text-forest-700' },
  caution: { label: 'Caution', cls: 'text-warn-ink' },
  difficult: { label: 'Difficult', cls: 'text-danger' },
} as const

const COMFORT_STYLE = {
  comfortable: { label: 'Comfortable', cls: 'text-forest-700' },
  chilly: { label: 'Chilly', cls: 'text-warn-ink' },
  harsh: { label: 'Harsh', cls: 'text-danger' },
} as const

export default function AccessibilityComfortCard({
  summary,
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
    } catch {
      /* clipboard blocked in headless/non-https contexts */
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  return (
    <section className="flex flex-col gap-3 px-4 py-3.5 sm:px-5">
      <div className="flex items-center gap-2">
        <Accessibility size={14} strokeWidth={1.75} className="text-muted" />
        <h2 className="font-display text-[13px] font-semibold tracking-tight text-ink">Visitor entry advisor</h2>
      </div>

      {/* Clean open typographic metrics — no nested boxes */}
      <div className="grid grid-cols-3 gap-4 border-y border-line py-2.5">
        <div>
          <div className="text-[11px] text-muted">Stroller / mobility</div>
          <div className={`mt-0.5 text-[13.5px] font-semibold ${pass.cls}`}>{pass.label}</div>
        </div>
        <div>
          <div className="flex items-center gap-1 text-[11px] text-muted">
            <ThermometerSnowflake size={11} className="text-faint" /> Queue comfort
          </div>
          <div className={`mt-0.5 text-[13.5px] font-semibold ${comfort.cls}`}>{comfort.label}</div>
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1 text-[11px] text-muted">
            <MapPin size={11} className="text-faint" /> Calmest entry
          </div>
          <div className="mt-0.5 truncate text-[13.5px] font-semibold text-ink">
            {summary.recommendedEntrance?.areaName ?? '—'}
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <div className="text-[10.5px] text-faint">Staff notice draft (approval required)</div>
          <p className="mt-0.5 text-[12px] leading-snug text-ink-2">“{summary.staffNoticeDraft}”</p>
        </div>
        <button
          type="button"
          onClick={copyNotice}
          className="inline-flex h-7 shrink-0 items-center justify-center gap-1.5 border border-line-strong bg-surface px-2.5 text-[11.5px] font-medium text-ink transition-colors hover:bg-canvas active:translate-y-px"
        >
          {copied ? <Check size={12} className="text-forest-600" /> : <Copy size={12} />}
          {copied ? 'Copied' : 'Copy notice'}
        </button>
      </div>
    </section>
  )
}
