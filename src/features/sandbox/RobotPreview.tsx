import { Bot, PauseCircle, PlayCircle, Shuffle } from 'lucide-react'
import type { RobotPlan } from './robotLogic'
import SourceTag from '../../components/ui/SourceTag'
import CommandFeed from './CommandFeed'

const DECISION = {
  HOLD: { cls: 'bg-warn-soft text-warn-ink border-[#ecd6a8]', Icon: PauseCircle, sub: 'Wait at hold point' },
  MOVE: { cls: 'bg-forest-50 text-forest-700 border-forest-200', Icon: PlayCircle, sub: 'Continue planned route' },
  REROUTE: { cls: 'bg-sim-soft text-sim-ink border-[#cfd4e8]', Icon: Shuffle, sub: 'Use southern service lane' },
}

export default function RobotPreview({ plan, baseTimestamp }: { plan: RobotPlan; baseTimestamp: string }) {
  const d = DECISION[plan.decision]
  return (
    <section className="flex flex-col rounded-xl border border-line bg-surface p-4 shadow-card">
      <div className="mb-2 flex items-center gap-2">
        <Bot size={15} className="text-sim" />
        <h2 className="font-display text-[14px] font-semibold">Future physical AI preview · Puhdas-01</h2>
        <span className="ml-auto">
          <SourceTag source="simulated" />
        </span>
      </div>
      <div className="flex items-start gap-3">
        <div className={`flex shrink-0 items-center gap-2 rounded-lg border px-3 py-2 ${d.cls}`}>
          <d.Icon size={22} strokeWidth={1.8} />
          <div>
            <div className="font-display text-[17px] font-bold leading-none">{plan.decision}</div>
            <div className="mt-0.5 text-[10.5px] font-medium opacity-80">{d.sub}</div>
          </div>
        </div>
        <p className="text-[12px] leading-snug text-ink-2">{plan.reason}</p>
      </div>
      <div className="mt-3 h-[112px]">
        <CommandFeed plan={plan} baseTimestamp={baseTimestamp} />
      </div>
      <p className="mt-1.5 text-[10.5px] text-faint">Optional concept preview of a downstream unit. Torikoe is staff decision-support; no hardware is controlled.</p>
    </section>
  )
}
