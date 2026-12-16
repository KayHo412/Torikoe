import { AlertOctagon, AlertTriangle, Info } from 'lucide-react'
import type { Severity } from '../../api/types'

export const SEVERITY_STYLE: Record<Severity, { label: string; text: string; bg: string; bar: string; Icon: typeof Info }> = {
  high: { label: 'High', text: 'text-danger', bg: 'bg-danger-soft border-danger/30', bar: 'bg-danger', Icon: AlertOctagon },
  medium: { label: 'Medium', text: 'text-warn-ink', bg: 'bg-warn-soft border-[#e5cb94]', bar: 'bg-warn', Icon: AlertTriangle },
  info: { label: 'Info', text: 'text-forest-700', bg: 'bg-forest-50 border-forest-200', bar: 'bg-forest-500', Icon: Info },
}

export default function SeverityBadge({ severity }: { severity: Severity }) {
  const s = SEVERITY_STYLE[severity]
  return (
    <span className={`inline-flex items-center gap-1 border px-1.5 py-px font-mono text-[10px] font-semibold uppercase tracking-[0.06em] ${s.bg} ${s.text}`}>
      <s.Icon size={11} strokeWidth={2} aria-hidden />
      {s.label}
    </span>
  )
}
