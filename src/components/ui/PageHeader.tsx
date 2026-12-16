import type { ReactNode } from 'react'
import ApiModeBadge from './ApiModeBadge'

export default function PageHeader({ crumb, pill, right }: { crumb: string; pill: ReactNode; right?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-surface px-4 py-2.5 lg:px-5">
      <div className="flex items-center gap-1.5 text-[12.5px]">
        <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-faint">Workspace</span>
        <span className="text-line-strong">/</span>
        <span className="font-display text-[14px] font-semibold text-ink">{crumb}</span>
      </div>
      {pill}
      <div className="ml-auto flex items-center gap-2">
        {right}
        <ApiModeBadge />
      </div>
    </header>
  )
}

export function ProvenancePill({ children, tone = 'real' }: { children: ReactNode; tone?: 'real' | 'sim' }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 border px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.08em] ${
        tone === 'sim'
          ? 'border-sim bg-sim text-white'
          : 'border-forest-200 bg-forest-50 text-forest-800'
      }`}
    >
      <span className={`h-1.5 w-1.5 ${tone === 'sim' ? 'bg-white' : 'bg-forest-600'}`} />
      {children}
    </span>
  )
}
