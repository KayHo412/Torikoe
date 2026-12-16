import { FlaskConical, Radio, Sigma } from 'lucide-react'

export type Source = 'real' | 'modelled' | 'simulated'

const MAP = {
  real: { label: 'Real data', Icon: Radio, cls: 'text-forest-800 border-forest-200 bg-forest-50', title: 'Actual Tampere Reality Twin sensor readings' },
  modelled: { label: 'Modelled', Icon: Sigma, cls: 'text-warn-ink border-[#e5cb94] bg-warn-soft', title: 'Calculated trends, indicators and projections' },
  simulated: { label: 'Simulated', Icon: FlaskConical, cls: 'text-sim-ink border-sim/40 bg-sim-soft', title: 'Artificially changed conditions or simulated actions' },
}

export default function SourceTag({ source, className = '' }: { source: Source; className?: string }) {
  const { label, Icon, cls, title } = MAP[source]
  return (
    <span
      title={title}
      className={`inline-flex items-center gap-1 border px-1.5 py-px font-mono text-[9.5px] font-medium uppercase tracking-[0.07em] leading-4 whitespace-nowrap ${cls} ${className}`}
    >
      <Icon size={10} strokeWidth={2} aria-hidden />
      {label}
    </span>
  )
}
