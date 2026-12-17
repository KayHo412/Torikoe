import { CloudSnow, FlaskConical, Sun, Thermometer, Users, WifiOff, Zap } from 'lucide-react'
import type { SandboxPreset } from '../../api/types'

const ICONS: Record<string, typeof Sun> = {
  sun: Sun,
  users: Users,
  snow: CloudSnow,
  zap: Zap,
  'wifi-off': WifiOff,
  thermometer: Thermometer,
}

export default function ScenarioPicker({
  presets,
  selected,
  modified,
  onSelect,
}: {
  presets: SandboxPreset[]
  selected: string | null
  modified: boolean
  onSelect: (p: SandboxPreset) => void
}) {
  const current = presets.find((p) => p.id === selected)
  return (
    <div className="rounded-[10px] border border-line bg-surface px-4 py-2.5 sm:px-5">
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
        <span className="mr-1 shrink-0 text-[12px] font-medium text-muted">Scenarios</span>
        {presets.map((p) => {
          const Icon = (p.icon && ICONS[p.icon]) || FlaskConical
          const sel = selected === p.id
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelect(p)}
              aria-pressed={sel}
              title={p.description}
              className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[6px] border px-3 text-[12.5px] font-medium transition-colors ${
                sel
                  ? 'border-sim bg-sim text-white'
                  : 'border-line bg-canvas/60 text-ink-2 hover:border-line-strong hover:bg-surface hover:text-ink'
              }`}
            >
              <Icon size={13} strokeWidth={1.8} />
              {p.name}
              {sel && modified && (
                <span className="rounded-[4px] bg-white/20 px-1.5 py-0.5 text-[10px] font-semibold leading-none">
                  Edited
                </span>
              )}
            </button>
          )
        })}
      </div>
      {current && <p className="mt-1.5 text-[12px] text-muted">{current.description}</p>}
    </div>
  )
}
