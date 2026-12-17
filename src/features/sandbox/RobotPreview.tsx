import { Bot, Crosshair, PauseCircle, PlayCircle, Shuffle } from 'lucide-react'
import type { RobotPlan } from './robotLogic'
import CommandFeed from './CommandFeed'

const DECISION = {
  HOLD: { cls: 'bg-warn-soft text-warn-ink border-warn/30', Icon: PauseCircle, label: 'Hold', sub: 'Wait at service area' },
  MOVE: { cls: 'bg-forest-50 text-forest-800 border-forest-200', Icon: PlayCircle, label: 'Move', sub: 'Direct aisle route' },
  REROUTE: { cls: 'bg-sim-soft text-sim-ink border-sim/35', Icon: Shuffle, label: 'Reroute', sub: 'Detour around busy area' },
}

export default function RobotPreview({ plan }: { plan: RobotPlan }) {
  const d = DECISION[plan.decision]
  return (
    <section className="flex flex-col overflow-hidden rounded-[10px] border border-line bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5 sm:px-5">
        <div className="flex items-center gap-2">
          <Bot size={15} strokeWidth={1.8} className="text-muted" />
          <h2 className="font-display text-[15px] font-semibold tracking-[-0.01em] text-ink">Service robot Puhdas-01</h2>
        </div>
        <span className="inline-flex items-center gap-1 text-[12px] text-muted">
          <Crosshair size={12} className="text-sim" />
          Destination: <span className="font-semibold text-ink">{plan.target.label}</span>
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-3 px-4 py-3.5 sm:px-5">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:gap-3">
          <div className={`flex shrink-0 items-center gap-2 rounded-[6px] border px-3 py-2 ${d.cls}`}>
            <d.Icon size={18} strokeWidth={1.8} />
            <div>
              <div className="font-display text-[15px] font-bold leading-none">{d.label}</div>
              <div className="mt-1 text-[11px] font-medium opacity-85">{d.sub}</div>
            </div>
          </div>
          <p className="text-[12.5px] leading-snug text-ink-2">{plan.reason}</p>
        </div>
        <div className="h-[104px]">
          <CommandFeed plan={plan} />
        </div>
      </div>
    </section>
  )
}
