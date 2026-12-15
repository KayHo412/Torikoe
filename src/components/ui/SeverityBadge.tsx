import { AlertOctagon, AlertTriangle, Info } from 'lucide-react'
import type { Severity } from '../../api/types'

export const SEVERITY_STYLE: Record<Severity, { label: string; text: string; bg: string; bar: string; Icon: typeof Info }> = {
  high: { label: 'High', text: 'text-danger', bg: 'bg-danger-soft', bar: 'bg-danger', Icon: AlertOctagon },
  medium: { label: 'Medium', text: 'text-warn-ink', bg: 'bg-warn-soft', bar: 'bg-warn', Icon: AlertTriangle },
  info: { label: 'Info', text: 'text-forest-700', bg: 'bg-forest-50', bar: 'bg-forest-400', Icon: Info },
}

export default function SeverityBadge({ severity }: { severity: Severity }) {
  const s = SEVERITY_STYLE[severity]
  return (
    <span className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${s.bg} ${s.text}`}>
      <s.Icon size={12} strokeWidth={2.2} aria-hidden />
      {s.label}
    </span>
  )
}
