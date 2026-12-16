import { ArrowRight } from 'lucide-react'
import type { BaselineComparison } from '../../api/types'
import { fmt, fmt1, signed } from '../../lib/format'

function Pair({ label, base, sim, delta, worse }: { label: string; base: string; sim: string; delta?: string; worse?: boolean }) {
  return (
    <div className="bg-surface px-3 py-2.5 sm:px-4">
      <div className="flex items-center justify-between gap-1.5">
        <span className="truncate font-mono text-[9.5px] font-medium uppercase tracking-[0.06em] text-muted">{label}</span>
        {delta && (
          <span
            className={`shrink-0 border px-1.5 py-px font-mono text-[10px] font-semibold tnum ${
              worse
                ? 'border-[#e5cb94] bg-warn-soft text-warn-ink'
                : delta.startsWith('±')
                  ? 'border-line bg-canvas text-muted'
                  : 'border-forest-200 bg-forest-50 text-forest-800'
            }`}
          >
            {delta}
          </span>
        )}
      </div>
      <div className="mt-1 flex items-baseline gap-1.5">
        <span className="font-mono text-[12px] text-faint tnum">{base}</span>
        <ArrowRight size={10} className="shrink-0 text-faint" />
        <span className="font-display text-[19px] font-semibold leading-none tnum text-sim-ink">{sim}</span>
      </div>
    </div>
  )
}

export default function ComparisonStrip({ c }: { c: BaselineComparison }) {
  const wc = c.simulatedWindChillC !== null && c.baselineWindChillC !== null ? c.simulatedWindChillC - c.baselineWindChillC : null
  return (
    <div className="grid grid-cols-1 divide-y divide-line border-b border-line bg-surface sm:grid-cols-3 sm:divide-x sm:divide-y-0">
      <Pair label="Pedestrians · 15m" base={fmt(c.baselineTotal)} sim={fmt(c.simulatedTotal)} delta={signed(c.deltaTotal)} worse={c.deltaTotal > 0} />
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
