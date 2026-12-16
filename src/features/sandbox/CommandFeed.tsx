import { useEffect, useRef, useState } from 'react'
import { Copy, Terminal } from 'lucide-react'
import type { RobotPlan } from './robotLogic'

export default function CommandFeed({ plan, baseTimestamp }: { plan: RobotPlan; baseTimestamp: string }) {
  const [lines, setLines] = useState<string[]>([])
  const seq = useRef(0)
  const box = useRef<HTMLDivElement>(null)
  const key = `${plan.decision}|${plan.trigger ?? ''}|${baseTimestamp}`

  useEffect(() => {
    seq.current += 1
    const s = String(seq.current % 60).padStart(2, '0')
    const msg = {
      t: `${baseTimestamp}:${s}`,
      unit: 'puhdas-01',
      cmd: plan.decision,
      via: plan.via,
      ...(plan.trigger ? { reason: plan.trigger } : {}),
      reeval_s: plan.decision === 'MOVE' ? 300 : 900,
      sim: true,
    }
    setLines((l) => [...l.slice(-11), JSON.stringify(msg)])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  useEffect(() => {
    box.current?.scrollTo({ top: box.current.scrollHeight, behavior: 'smooth' })
  }, [lines])

  return (
    <div className="flex h-full flex-col overflow-hidden border border-ink bg-[#121715] text-[#cfd8d3]">
      <div className="flex items-center gap-2 border-b border-white/10 px-3 py-1.5">
        <Terminal size={12} className="text-forest-300" />
        <span className="font-mono text-[10.5px] font-medium tracking-wide text-white/80">torikoe/robot/v1</span>
        <span className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigator.clipboard?.writeText(lines.join('\n'))}
            className="grid h-5 w-5 place-items-center text-white/60 hover:bg-white/10 hover:text-white"
            aria-label="Copy commands"
          >
            <Copy size={11} />
          </button>
        </span>
      </div>
      <div ref={box} className="scroll-thin flex-1 space-y-1 overflow-y-auto p-3 font-mono text-[10.5px] leading-relaxed">
        {lines.map((l, i) => {
          const cmd = l.match(/"cmd":"(\w+)"/)?.[1]
          const c = cmd === 'HOLD' ? 'text-[#e6b75c]' : cmd === 'REROUTE' ? 'text-[#a9b6e6]' : 'text-forest-300'
          return (
            <div key={i} className={i === lines.length - 1 ? 'opacity-100' : 'opacity-55'}>
              <span className="text-white/35">&gt; </span>
              <span className={c}>{l}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
