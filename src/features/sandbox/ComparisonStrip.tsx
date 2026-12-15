import { ArrowRight } from 'lucide-react'
import type { BaselineComparison } from '../../api/types'
import { fmt, fmt1, signed } from '../../lib/format'

function Pair({ label, base, sim, delta, worse }: { label: string; base: string; sim: string; delta?: string; worse?: boolean }) {
  return (
    <div className="flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2 shadow-card">
      <div className="min-w-0 flex-1">
        <div className="truncate text-[11px] font-medium text-muted">{label}</div>
        <div className="mt-0.5 flex items-baseline gap-1.5">
          <span className="text-[13px] text-faint tnum">{base}</span>
          <ArrowRight size={12} className="text-faint" />
          <span className="font-display text-[19px] font-semibold leading-none tnum text-sim-ink">{sim}</span>
        </div>
      </div>
      {delta && (
        <span className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold tnum ${worse ? 'bg-warn-soft text-warn-ink' : delta.startsWith('±') ? 'bg-canvas text-muted' : 'bg-forest-50 text-forest-700'}`}>
          {delta}
        </span>
      )}
    </div>
  )
}

export default function ComparisonStrip({ c }: { c: BaselineComparison }) {
  const wc = c.simulatedWindChillC !== null && c.baselineWindChillC !== null ? c.simulatedWindChillC - c.baselineWindChillC : null
  return (
    <div className="grid grid-cols-3 gap-3">
      <Pair label="Pedestrians · 15 min" base={fmt(c.baselineTotal)} sim={fmt(c.simulatedTotal)} delta={signed(c.deltaTotal)} worse={c.deltaTotal > 0} />
      <Pair
        label="Alerts"
        base={String(c.baselineAlertCount)}
        sim={String(c.simulatedAlertCount)}
        delta={signed(c.simulatedAlertCount - c.baselineAlertCount)}
        worse={c.simulatedAlertCount > c.baselineAlertCount}
      />
      <Pair
        label="Wind chill °C"
        base={fmt1(c.baselineWindChillC)}
        sim={fmt1(c.simulatedWindChillC)}
        delta={wc === null ? undefined : `${wc > 0 ? '+' : wc < 0 ? '−' : '±'}${fmt1(Math.abs(wc))}°`}
        worse={wc !== null && wc < 0}
      />
    </div>
  )
}
