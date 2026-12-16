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
    <div className="border-b border-line bg-canvas/40 px-3 py-2 sm:px-5">
      <div className="flex items-center gap-1 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
        <span className="mr-1.5 shrink-0 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-faint">Presets</span>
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
              className={`inline-flex h-7 shrink-0 items-center gap-1.5 border px-2.5 text-[12px] font-medium transition-colors active:translate-y-px ${
                sel
                  ? 'border-sim bg-sim text-white'
                  : 'border-line bg-surface text-ink-2 hover:border-line-strong hover:text-ink'
              }`}
            >
              <Icon size={12} strokeWidth={1.75} />
              {p.name}
              {sel && modified && <span className="bg-white/20 px-1 font-mono text-[9.5px] uppercase">mod</span>}
            </button>
          )
        })}
      </div>
      {current && <p className="mt-1 text-[11.5px] text-muted">{current.description}</p>}
    </div>
  )
}
