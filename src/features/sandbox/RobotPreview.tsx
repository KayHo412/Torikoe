import { Bot, PauseCircle, PlayCircle, Shuffle } from 'lucide-react'
import type { RobotPlan } from './robotLogic'
import CommandFeed from './CommandFeed'

const DECISION = {
  HOLD: { cls: 'bg-warn-soft text-warn-ink border-[#e5cb94]', Icon: PauseCircle, sub: 'Wait at hold point' },
  MOVE: { cls: 'bg-forest-50 text-forest-800 border-forest-200', Icon: PlayCircle, sub: 'Continue planned route' },
  REROUTE: { cls: 'bg-sim-soft text-sim-ink border-sim/40', Icon: Shuffle, sub: 'Southern service lane' },
}

export default function RobotPreview({ plan, baseTimestamp }: { plan: RobotPlan; baseTimestamp: string }) {
  const d = DECISION[plan.decision]
  return (
    <section className="flex flex-col bg-surface">
      <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
        <div className="flex items-center gap-2">
          <Bot size={14} strokeWidth={1.75} className="text-muted" />
          <h2 className="font-display text-[13px] font-semibold">Physical AI preview · Puhdas-01</h2>
        </div>
        <span className="font-mono text-[10.5px] text-faint">Concept only</span>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-start gap-3">
          <div className={`flex shrink-0 items-center gap-2 border px-2.5 py-2 ${d.cls}`}>
            <d.Icon size={18} strokeWidth={1.75} />
            <div>
              <div className="font-mono text-[14px] font-bold leading-none">{plan.decision}</div>
              <div className="mt-1 text-[10.5px] font-medium opacity-80">{d.sub}</div>
            </div>
          </div>
          <p className="text-[12px] leading-snug text-ink-2">{plan.reason}</p>
        </div>
        <div className="h-[110px]">
          <CommandFeed plan={plan} baseTimestamp={baseTimestamp} />
        </div>
      </div>
    </section>
  )
}
