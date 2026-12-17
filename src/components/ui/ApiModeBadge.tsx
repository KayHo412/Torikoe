import { Wifi, WifiOff } from 'lucide-react'
import useApiMode from '../../hooks/useApiMode'

export default function ApiModeBadge({
  compact = false,
  onDark = false,
}: {
  compact?: boolean
  onDark?: boolean
}) {
  const mode = useApiMode()
  const cfg =
    mode === 'live'
      ? {
          cls: onDark
            ? 'border-forest-300/25 bg-forest-500/20 text-forest-100'
            : 'border-forest-200 bg-forest-50 text-forest-700',
          dot: onDark ? 'bg-forest-300' : 'bg-forest-600',
          label: 'Live CSV',
          Icon: Wifi,
        }
      : mode === 'mock'
        ? {
            cls: onDark
              ? 'border-amber-300/30 bg-amber-500/20 text-amber-100'
              : 'border-warn/30 bg-warn-soft text-warn-ink',
            dot: 'bg-warn',
            label: 'Offline demo',
            Icon: WifiOff,
          }
        : {
            cls: onDark ? 'border-white/15 bg-white/5 text-white/70' : 'border-line bg-canvas text-muted',
            dot: 'bg-faint',
            label: 'Connecting…',
            Icon: Wifi,
          }

  return (
    <span
      className={`inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[12px] font-medium ${cfg.cls}`}
      title={mode === 'mock' ? 'Backend unreachable; showing bundled demo sample.' : 'Connected to local Reality Twin CSV backend'}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} aria-hidden />
      {!compact && cfg.label}
    </span>
  )
}
