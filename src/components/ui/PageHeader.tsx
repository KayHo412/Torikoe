import type { ReactNode } from 'react'
import ApiModeBadge from './ApiModeBadge'

export default function PageHeader({ crumb, pill, right }: { crumb: string; pill: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <div className="flex items-center gap-1.5 text-[13px]">
        <span className="text-muted">Workspace</span>
        <span className="text-faint">/</span>
        <span className="font-display font-semibold text-ink">{crumb}</span>
      </div>
      {pill}
      <div className="ml-auto flex items-center gap-2">
        {right}
        <ApiModeBadge />
      </div>
    </div>
  )
}

export function ProvenancePill({ children, tone = 'real' }: { children: ReactNode; tone?: 'real' | 'sim' }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-[0.1em] ${
        tone === 'sim' ? 'bg-sim text-white' : 'border border-forest-200 bg-forest-50 text-forest-700'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${tone === 'sim' ? 'bg-white/80' : 'bg-forest-500'}`} />
      {children}
    </span>
  )
}
