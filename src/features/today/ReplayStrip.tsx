import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Pause, Play, Zap } from 'lucide-react'
import type { TimelineResponse } from '../../api/types'

export default function ReplayStrip({
  timeline,
  index,
  onChange,
  loading,
}: {
  timeline: TimelineResponse
  index: number
  onChange: (i: number) => void
  loading: boolean
}) {
  const [playing, setPlaying] = useState(false)
  const slots = timeline.slots
  const last = slots.length - 1
  const idxRef = useRef(index)
  idxRef.current = index

  useEffect(() => {
    if (!playing) return
    const t = setInterval(() => {
      if (idxRef.current >= last) return setPlaying(false)
      onChange(idxRef.current + 1)
    }, 2000)
    return () => clearInterval(t)
  }, [playing, last, onChange])

  const step = (d: number) => onChange(Math.max(0, Math.min(last, index + d)))
  const btn = 'inline-flex h-8 items-center gap-1 rounded-lg border border-line bg-white px-2.5 text-[12.5px] font-medium text-ink-2 hover:bg-canvas disabled:opacity-35'

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-line bg-surface px-3 py-2 shadow-card">
      <div className="flex items-center gap-1.5">
        <button type="button" className={btn} disabled={index <= 0} onClick={() => step(-1)}>
          <ChevronLeft size={15} /> Prev 15m
        </button>
        <div className={`min-w-[104px] px-1 text-center ${loading ? 'animate-shimmer' : ''}`}>
          <span className="font-display text-[20px] font-semibold tracking-tight tnum">{slots[index]?.timestamp ?? '—'}</span>
          <span className="ml-1 text-[11px] font-medium text-muted">EET</span>
        </div>
        <button type="button" className={btn} disabled={index >= last} onClick={() => step(1)}>
          Next 15m <ChevronRight size={15} />
        </button>
        <button
          type="button"
          disabled={last < 1}
          onClick={() => {
            if (!playing && index >= last) onChange(0)
            setPlaying((p) => !p)
          }}
          className={`ml-1 inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[12.5px] font-semibold text-white disabled:opacity-40 ${
            playing ? 'bg-ink-2 hover:bg-ink' : 'bg-forest-600 hover:bg-forest-700'
          }`}
        >
          {playing ? <Pause size={13} fill="currentColor" /> : <Play size={13} fill="currentColor" />}
          {playing ? 'Pause' : 'Play'}
        </button>
      </div>

      {/* Range slider with alert ticks */}
      <div className="relative min-w-[200px] flex-1 px-1">
        <input
          type="range"
          min={0}
          max={last}
          value={index}
          onChange={(e) => onChange(Number(e.target.value))}
          aria-label="Replay time"
          aria-valuetext={slots[index]?.timestamp}
          className="range"
          style={{ ['--range-pct' as string]: `${(index / Math.max(1, last)) * 100}%`, ['--range-fill' as string]: 'var(--color-forest-500)' }}
        />
        <div className="pointer-events-none absolute inset-x-1 -bottom-1.5 h-1.5">
          {slots.map((s) =>
            s.alertCount > 0 ? (
              <span key={s.index} className="absolute h-1.5 w-[3px] -translate-x-1/2 rounded-full bg-warn" style={{ left: `${(s.index / Math.max(1, last)) * 100}%` }} />
            ) : null,
          )}
        </div>
        <div className="pointer-events-none absolute inset-x-1 -top-3 flex justify-between text-[9.5px] text-faint tnum">
          <span>{slots[0]?.timestamp}</span>
          <span>{slots[last]?.timestamp}</span>
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <span className="flex items-center gap-1 text-[11px] font-medium text-muted">
          <Zap size={12} className="text-warn" /> Surges
        </span>
        {timeline.surgeTimestamps.map((ts) => {
          const i = slots.findIndex((s) => s.timestamp === ts)
          if (i === -1) return null
          return (
            <button
              key={ts}
              type="button"
              onClick={() => onChange(i)}
              className={`h-7 rounded-full border px-2.5 text-[12px] font-semibold tnum transition-colors ${
                i === index ? 'border-warn bg-warn-soft text-warn-ink' : 'border-line bg-white text-ink-2 hover:border-warn/60'
              }`}
            >
              {ts}
            </button>
          )
        })}
      </div>
    </div>
  )
}
