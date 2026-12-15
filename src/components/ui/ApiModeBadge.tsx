import useApiMode from '../../hooks/useApiMode'

export default function ApiModeBadge({ compact = false }: { compact?: boolean }) {
  const mode = useApiMode()
  const cfg =
    mode === 'live'
      ? { dot: 'bg-forest-500', text: 'text-forest-700', bg: 'bg-forest-50 border-forest-100', label: 'Live API · Reality Twin CSV' }
      : mode === 'mock'
        ? { dot: 'bg-warn', text: 'text-warn-ink', bg: 'bg-warn-soft border-[#ecd6a8]', label: 'Demo dataset · backend offline' }
        : { dot: 'bg-faint', text: 'text-muted', bg: 'bg-canvas border-line', label: 'Connecting…' }
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-[11.5px] font-medium ${cfg.bg} ${cfg.text}`}
      title={mode === 'mock' ? 'The /api backend is unreachable; a bundled sample of the Reality Twin export is used instead.' : undefined}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
      {!compact && cfg.label}
    </span>
  )
}
