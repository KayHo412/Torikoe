import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight, Check, CheckCheck, ChevronDown, Clock, CloudSnow, Download, RotateCcw, ShieldCheck, Signal, Snowflake, Trash2, Wind, Zap } from 'lucide-react'
import { api } from '../../api/client'
import type { AlertAction, OperationalAdvisory, OperationalAlert } from '../../api/types'
import { SEVERITY_RANK, fmt, pct } from '../../lib/format'
import SeverityBadge, { SEVERITY_STYLE } from '../../components/ui/SeverityBadge'

const RESOLUTION_TAGS = [
  'Redirected crowd',
  'Cleared stall queue',
  'Gritted ice/slush',
  'Checked — normal',
] as const

export function AlertCard({
  alert,
  onAction,
  onHover,
  focused,
  isNew,
  showTimestamp = false,
}: {
  alert: OperationalAlert
  onAction?: (alertId: string, action: AlertAction, note?: string | null) => void
  onHover?: (id: string | null) => void
  focused?: boolean
  isNew?: boolean
  showTimestamp?: boolean
}) {
  const [pickingTag, setPickingTag] = useState(false)
  const s = SEVERITY_STYLE[alert.severity]
  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      onMouseEnter={() => onHover?.(alert.areaId)}
      onMouseLeave={() => onHover?.(null)}
      className={`relative border-b border-line bg-surface py-3 pl-4 pr-3.5 transition-colors ${focused ? 'bg-canvas/70' : ''} ${
        alert.acknowledged && !alert.resolved ? 'opacity-75' : ''
      }`}
    >
      <span className={`absolute left-0 top-0 h-full w-[3px] ${s.bar}`} />
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <SeverityBadge severity={alert.severity} />
        {showTimestamp && alert.timestamp && alert.timestamp !== 'Now' && (
          <span className="inline-flex items-center gap-1 font-mono text-[10.5px] font-medium tnum text-muted">
            <Clock size={10} strokeWidth={2} />
            {alert.timestamp} EET
          </span>
        )}
        {isNew && <span className="bg-sim px-1.5 py-px font-mono text-[9.5px] font-semibold uppercase text-white">New</span>}
        {alert.acknowledged && !alert.resolved && (
          <span className="border border-line bg-canvas px-1.5 py-px font-mono text-[9.5px] font-semibold uppercase text-muted">
            Ack{alert.acknowledgedAt ? ` ${alert.acknowledgedAt}` : ''}
          </span>
        )}
        <span className="ml-auto flex items-center gap-1 font-mono text-[11px] font-semibold tnum text-ink-2">
          {fmt(alert.previousCount)} <ArrowRight size={10} className="text-faint" /> {fmt(alert.latestCount)}
          <span className={s.text}>({pct(alert.changePercent)})</span>
        </span>
      </div>
      <h3 className="mt-1.5 text-[13px] font-semibold leading-snug text-ink">{alert.title}</h3>
      <p className="mt-1 text-[12px] leading-snug text-ink-2">
        <span className="font-semibold text-forest-700">Steward · </span>
        {alert.recommendation}
      </p>
      {onAction && (
        <div className="mt-2.5">
          <div className="flex items-center gap-1.5">
            {!alert.resolved && !alert.acknowledged && (
              <button
                type="button"
                onClick={() => onAction(alert.id, 'acknowledge')}
                className="inline-flex h-6 items-center gap-1 border border-line-strong bg-surface px-2 text-[11px] font-medium text-ink-2 hover:bg-canvas hover:text-ink active:translate-y-px"
              >
                <Check size={11} /> Acknowledge
              </button>
            )}
            {!alert.resolved && (
              <button
                type="button"
                onClick={() => setPickingTag((v) => !v)}
                aria-expanded={pickingTag}
                className="inline-flex h-6 items-center gap-1 border border-forest-600 bg-forest-600 px-2 text-[11px] font-semibold text-white hover:bg-forest-700 active:translate-y-px"
              >
                <CheckCheck size={11} /> Resolve
              </button>
            )}
            {(alert.acknowledged || alert.resolved) && (
              <button
                type="button"
                onClick={() => {
                  setPickingTag(false)
                  onAction(alert.id, 'reset')
                }}
                className="ml-auto inline-flex items-center gap-1 font-mono text-[10.5px] font-medium text-muted hover:text-ink"
              >
                <RotateCcw size={10} /> Reset
              </button>
            )}
          </div>
          {pickingTag && !alert.resolved && (
            <div className="mt-2 border border-line bg-canvas/70 p-2">
              <div className="flex items-center justify-between gap-2 font-mono text-[9.5px] uppercase tracking-[0.06em] text-muted">
                <span>Action taken</span>
                <button type="button" onClick={() => setPickingTag(false)} className="text-faint hover:text-ink">
                  Cancel
                </button>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {RESOLUTION_TAGS.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => {
                      setPickingTag(false)
                      onAction(alert.id, 'resolve', tag)
                    }}
                    className="border border-line-strong bg-surface px-2 py-1 text-[10.5px] font-medium text-ink-2 hover:border-forest-600 hover:bg-forest-50 hover:text-forest-800 active:translate-y-px"
                  >
                    {tag}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setPickingTag(false)
                    onAction(alert.id, 'resolve', null)
                  }}
                  className="border border-line bg-surface px-2 py-1 font-mono text-[10px] text-muted hover:border-line-strong hover:text-ink"
                >
                  Skip tag
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </motion.article>
  )
}

const ADVISORY_ICON = {
  'weather-cold': CloudSnow,
  'weather-wind': Wind,
  'weather-freeze-thaw': Snowflake,
  'combined-weather-surge': Zap,
  'sensor-health': Signal,
}

export function AdvisoryItem({ a, isNew }: { a: OperationalAdvisory; isNew?: boolean }) {
  const Icon = ADVISORY_ICON[a.category] ?? Signal
  const s = SEVERITY_STYLE[a.severity]
  return (
    <motion.div layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex gap-2.5 border-b border-line bg-canvas/40 px-3.5 py-2.5 last:border-b-0">
      <Icon size={14} strokeWidth={1.75} className={`mt-0.5 shrink-0 ${s.text}`} />
      <div className="min-w-0">
        <div className="flex items-center gap-1.5">
          <h4 className="text-[12.5px] font-semibold text-ink">{a.title}</h4>
          {isNew && <span className="bg-sim px-1 py-px font-mono text-[9px] font-semibold uppercase text-white">New</span>}
        </div>
        <p className="mt-0.5 text-[11.5px] leading-snug text-muted">{a.reason}</p>
        <p className="mt-1 text-[11.5px] leading-snug text-ink-2">→ {a.recommendation}</p>
      </div>
    </motion.div>
  )
}

export default function AlertsPanel({
  alerts,
  advisories,
  onAction,
  onClearHistory,
  focusedAreaId,
  onHover,
}: {
  alerts: OperationalAlert[]
  advisories: OperationalAdvisory[]
  onAction: (alertId: string, action: AlertAction, note?: string | null) => void
  onClearHistory?: () => void
  focusedAreaId: string | null
  onHover: (id: string | null) => void
}) {
  const [showResolved, setShowResolved] = useState(true)
  const open = alerts
    .filter((a) => !a.resolved)
    .sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] || Number(a.acknowledged) - Number(b.acknowledged) || b.timestamp.localeCompare(a.timestamp))
  const resolved = alerts.filter((a) => a.resolved)

  async function handleExportCsv() {
    const csv = await api.exportIncidentsCsv(alerts)
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'torikoe-shift-report.csv'
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  }

  return (
    <div>
      <div>
        <AnimatePresence initial={false} mode="popLayout">
          {open.map((a) => (
            <AlertCard
              key={a.id}
              alert={a}
              onAction={onAction}
              onHover={onHover}
              focused={focusedAreaId === a.areaId}
              showTimestamp
            />
          ))}
        </AnimatePresence>
        {open.length === 0 && (
          <div className="flex items-center gap-2.5 border-b border-line bg-forest-50/50 px-4 py-3">
            <ShieldCheck size={15} strokeWidth={1.75} className="shrink-0 text-forest-600" />
            <span className="text-[12px] text-ink-2">
              <span className="font-semibold text-forest-800">No open incidents.</span> All detected surges have been resolved.
            </span>
          </div>
        )}
        {resolved.length > 0 && (
          <div className="border-b border-line bg-canvas/40 px-4 py-2">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowResolved((v) => !v)}
                className="flex items-center gap-1 font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-muted hover:text-ink"
                aria-expanded={showResolved}
              >
                <ChevronDown size={13} className={`transition-transform ${showResolved ? 'rotate-180' : ''}`} />
                Past resolved ({resolved.length})
              </button>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1 font-mono text-[10px] text-muted hover:text-ink"
                  title="Download shift incident report as CSV"
                >
                  <Download size={10} /> Export CSV
                </button>
                {onClearHistory && (
                  <button
                    type="button"
                    onClick={onClearHistory}
                    className="inline-flex items-center gap-1 font-mono text-[10px] text-faint hover:text-danger"
                    title="Clear stored incident history"
                  >
                    <Trash2 size={10} /> Clear log
                  </button>
                )}
              </div>
            </div>
            {showResolved && (
              <div className="mt-2 divide-y divide-line border border-line bg-surface">
                {resolved.map((a) => (
                  <div key={a.id} className="px-2.5 py-2 text-[11.5px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-1.5 font-medium text-ink-2">
                        <CheckCheck size={12} className="shrink-0 text-forest-600" />
                        <span className="truncate">{a.areaName}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => onAction(a.id, 'reset')}
                        className="shrink-0 font-mono text-[10px] font-medium text-muted hover:text-ink"
                      >
                        Reopen
                      </button>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 font-mono text-[10px] tnum text-muted">
                      <span>Detected {a.timestamp} EET</span>
                      <span>·</span>
                      <span>
                        {fmt(a.previousCount)}→{fmt(a.latestCount)} ({pct(a.changePercent)})
                      </span>
                      {a.resolvedAt && (
                        <>
                          <span>·</span>
                          <span>Resolved {a.resolvedAt}</span>
                        </>
                      )}
                    </div>
                    {a.resolutionNote && (
                      <div className="mt-1 inline-flex border border-forest-600/25 bg-forest-50 px-1.5 py-0.5 font-mono text-[9.5px] font-medium text-forest-800">
                        {a.resolutionNote}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <div>
        <div className="border-b border-line bg-canvas/70 px-4 py-1.5 font-mono text-[9.5px] font-semibold uppercase tracking-[0.1em] text-faint">
          Advisories · weather & sensor health
        </div>
        <div>
          {advisories.map((a) => (
            <AdvisoryItem key={a.id} a={a} />
          ))}
          {advisories.length === 0 && <p className="px-4 py-3 text-[12px] text-muted">No advisories. Weather and sensors within normal range.</p>}
        </div>
      </div>
    </div>
  )
}
