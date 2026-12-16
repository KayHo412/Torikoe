import { Bus, CloudSnow, FlaskConical, Sun, Thermometer, Users, WifiOff, Zap } from 'lucide-react'
import type { SandboxPreset } from '../../api/types'

const ICONS: Record<string, typeof Sun> = {
  sun: Sun,
  users: Users,
  snow: CloudSnow,
  zap: Zap,
  'wifi-off': WifiOff,
  thermometer: Thermometer,
  bus: Bus,
}
const BY_ID: Record<string, typeof Sun> = {
  'normal-afternoon': Sun,
  'walkway-surge': Users,
  'extreme-winter': CloudSnow,
  'combined-peak': Zap,
  'sensor-failure': WifiOff,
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
    <div className="rounded-xl border border-line bg-surface px-3 py-2 shadow-card">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-faint">Presets</span>
        {presets.map((p) => {
          const Icon = (p.icon && ICONS[p.icon]) || BY_ID[p.id] || FlaskConical
          const sel = selected === p.id
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelect(p)}
              aria-pressed={sel}
              title={p.description}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[12.5px] font-medium transition-colors ${
                sel ? 'border-sim bg-sim text-white' : 'border-line bg-white text-ink-2 hover:border-sim/50'
              }`}
            >
              <Icon size={14} />
              {p.name}
              {sel && modified && <span className="rounded bg-white/20 px-1 text-[10px]">modified</span>}
            </button>
          )
        })}
      </div>
      {current && <p className="mt-1.5 text-[11.5px] text-muted">{current.description}</p>}
    </div>
  )
}
