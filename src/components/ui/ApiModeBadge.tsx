import { Wifi, WifiOff } from 'lucide-react'
import useApiMode from '../../hooks/useApiMode'

export default function ApiModeBadge({ compact = false }: { compact?: boolean }) {
  const mode = useApiMode()
  const cfg =
    mode === 'live'
      ? { text: 'text-forest-700', label: 'Live CSV', Icon: Wifi }
      : mode === 'mock'
        ? { text: 'text-warn-ink', label: 'Offline demo', Icon: WifiOff }
        : { text: 'text-muted', label: 'Connecting…', Icon: Wifi }
  return (
    <span
      className={`inline-flex items-center gap-1.5 font-mono text-[11px] font-medium ${cfg.text}`}
      title={mode === 'mock' ? 'Backend unreachable; showing bundled demo sample.' : 'Connected to local Reality Twin CSV backend'}
    >
      <cfg.Icon size={12} strokeWidth={1.9} aria-hidden />
      {!compact && cfg.label}
    </span>
  )
}
