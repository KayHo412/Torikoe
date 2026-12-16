import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight, Bus, Check, CheckCheck, ChevronDown, CloudSnow, Compass, RotateCcw, ShieldCheck, Signal, Snowflake, Wind, Zap } from 'lucide-react'
import type { AlertAction, OperationalAdvisory, OperationalAlert } from '../../api/types'
import { SEVERITY_RANK, fmt, pct } from '../../lib/format'
import SeverityBadge, { SEVERITY_STYLE } from '../../components/ui/SeverityBadge'

export function AlertCard({
  alert,
  onAction,
  onHover,
  focused,
  isNew,
}: {
  alert: OperationalAlert
  onAction?: (areaId: string, action: AlertAction) => void
  onHover?: (id: string | null) => void
  focused?: boolean
  isNew?: boolean
}) {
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
        alert.acknowledged && !alert.resolved ? 'opacity-70' : ''
      }`}
    >
      <span className={`absolute left-0 top-0 h-full w-[3px] ${s.bar}`} />
      <div className="flex items-center gap-1.5">
        <SeverityBadge severity={alert.severity} />
        {isNew && <span className="bg-sim px-1.5 py-px font-mono text-[9.5px] font-semibold uppercase text-white">New</span>}
        {alert.acknowledged && !alert.resolved && (
          <span className="border border-line bg-canvas px-1.5 py-px font-mono text-[9.5px] font-semibold uppercase text-muted">Ack</span>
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
        <div className="mt-2.5 flex items-center gap-1.5">
          {!alert.resolved && !alert.acknowledged && (
            <button
              type="button"
              onClick={() => onAction(alert.areaId, 'acknowledge')}
              className="inline-flex h-6 items-center gap-1 border border-line-strong bg-surface px-2 text-[11px] font-medium text-ink-2 hover:bg-canvas hover:text-ink active:translate-y-px"
            >
              <Check size={11} /> Acknowledge
            </button>
          )}
          {!alert.resolved && (
            <button
              type="button"
              onClick={() => onAction(alert.areaId, 'resolve')}
              className="inline-flex h-6 items-center gap-1 border border-forest-600 bg-forest-600 px-2 text-[11px] font-semibold text-white hover:bg-forest-700 active:translate-y-px"
            >
              <CheckCheck size={11} /> Resolve
            </button>
          )}
          {(alert.acknowledged || alert.resolved) && (
            <button
              type="button"
              onClick={() => onAction(alert.areaId, 'reset')}
              className="ml-auto inline-flex items-center gap-1 font-mono text-[10.5px] font-medium text-muted hover:text-ink"
            >
              <RotateCcw size={10} /> Reset
            </button>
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
  'transit-arrival-wave': Bus,
  'micro-climate-wind': Compass,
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
  focusedAreaId,
  onHover,
}: {
  alerts: OperationalAlert[]
  advisories: OperationalAdvisory[]
  onAction: (areaId: string, action: AlertAction) => void
  focusedAreaId: string | null
  onHover: (id: string | null) => void
}) {
  const [showResolved, setShowResolved] = useState(false)
  const open = alerts
    .filter((a) => !a.resolved)
    .sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] || Number(a.acknowledged) - Number(b.acknowledged))
  const resolved = alerts.filter((a) => a.resolved)

  return (
    <div>
      <div>
        <AnimatePresence initial={false} mode="popLayout">
          {open.map((a) => (
            <AlertCard key={a.id} alert={a} onAction={onAction} onHover={onHover} focused={focusedAreaId === a.areaId} />
          ))}
        </AnimatePresence>
        {open.length === 0 && (
          <div className="flex items-center gap-2.5 border-b border-line bg-forest-50/50 px-4 py-3">
            <ShieldCheck size={15} strokeWidth={1.75} className="shrink-0 text-forest-600" />
            <span className="text-[12px] text-ink-2">
              <span className="font-semibold text-forest-800">All corridors calm.</span> No corridor exceeds the alert rule.
            </span>
          </div>
        )}
        {resolved.length > 0 && (
          <div className="border-b border-line bg-canvas/40 px-4 py-2">
            <button
              type="button"
              onClick={() => setShowResolved((v) => !v)}
              className="flex items-center gap-1 font-mono text-[11px] font-medium text-muted hover:text-ink"
              aria-expanded={showResolved}
            >
              <ChevronDown size={13} className={`transition-transform ${showResolved ? 'rotate-180' : ''}`} /> Resolved ({resolved.length})
            </button>
            {showResolved && (
              <div className="mt-1.5 divide-y divide-line border border-line bg-surface">
                {resolved.map((a) => (
                  <div key={a.id} className="flex items-center gap-2 px-2.5 py-1.5 text-[11.5px] text-muted">
                    <CheckCheck size={12} className="text-forest-600" />
                    <span className="flex-1 truncate">{a.title}</span>
                    <button type="button" onClick={() => onAction(a.areaId, 'reset')} className="font-mono text-[10.5px] font-medium hover:text-ink">
                      Reopen
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <div>
        <div className="border-b border-line bg-canvas/70 px-4 py-1.5 font-mono text-[9.5px] font-semibold uppercase tracking-[0.1em] text-faint">
          Advisories · weather, transit & sensor health
        </div>
        <div>
          {advisories.map((a) => (
            <AdvisoryItem key={a.id} a={a} />
          ))}
          {advisories.length === 0 && <p className="px-4 py-3 text-[12px] text-muted">No advisories. Weather, transit, and sensors within normal range.</p>}
        </div>
      </div>
    </div>
  )
}
