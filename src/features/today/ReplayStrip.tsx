import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Pause, Play, Zap } from 'lucide-react'
import type { TimelineResponse } from '../../api/types'

export default function ReplayStrip({
  timeline,
  index,
  onChange,
  loading,
  dateLabel,
}: {
  timeline: TimelineResponse
  index: number
  onChange: (i: number) => void
  loading: boolean
  dateLabel?: string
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
  const btn =
    'inline-flex h-7 items-center gap-1 border border-line bg-surface px-2 text-[12px] font-medium text-ink-2 transition-colors hover:border-line-strong hover:bg-canvas hover:text-ink active:translate-y-px disabled:opacity-35'

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-canvas/40 px-3 py-2 sm:px-5">
      <div className="flex items-center gap-1">
        <button type="button" className={btn} disabled={index <= 0} onClick={() => step(-1)} aria-label="Previous 15 minutes">
          <ChevronLeft size={14} strokeWidth={1.8} />
          <span className="hidden sm:inline">Prev</span>
        </button>
        <div className={`min-w-[84px] px-2 text-center ${loading ? 'animate-shimmer' : ''}`}>
          <span className="font-mono text-[15px] font-semibold tracking-tight tnum text-ink">{slots[index]?.timestamp ?? '—'}</span>
          <span className="ml-1 font-mono text-[10px] text-muted">EET</span>
        </div>
        <button type="button" className={btn} disabled={index >= last} onClick={() => step(1)} aria-label="Next 15 minutes">
          <span className="hidden sm:inline">Next</span>
          <ChevronRight size={14} strokeWidth={1.8} />
        </button>
        <button
          type="button"
          disabled={last < 1}
          onClick={() => {
            if (!playing && index >= last) onChange(0)
            setPlaying((p) => !p)
          }}
          className={`ml-1 inline-flex h-7 items-center gap-1.5 border px-2.5 text-[12px] font-medium text-white transition-colors active:translate-y-px disabled:opacity-40 ${
            playing
              ? 'border-ink bg-ink hover:bg-ink-2'
              : 'border-forest-600 bg-forest-600 hover:border-forest-700 hover:bg-forest-700'
          }`}
        >
          {playing ? <Pause size={11} fill="currentColor" /> : <Play size={11} fill="currentColor" />}
          {playing ? 'Pause' : 'Play'}
        </button>
        {dateLabel && <span className="ml-2 hidden font-mono text-[11px] text-muted xl:inline">{dateLabel}</span>}
      </div>

      {/* Range slider with alert ticks */}
      <div className="relative min-w-[160px] flex-1 px-1 pt-2">
        <input
          type="range"
          min={0}
          max={last}
          value={index}
          onChange={(e) => onChange(Number(e.target.value))}
          aria-label="Replay time"
          aria-valuetext={slots[index]?.timestamp}
          className="range"
          style={{ ['--range-pct' as string]: `${(index / Math.max(1, last)) * 100}%`, ['--range-fill' as string]: 'var(--color-forest-600)' }}
        />
        <div className="pointer-events-none absolute inset-x-1 -bottom-1 h-1.5">
          {slots.map((s) =>
            s.alertCount > 0 ? (
              <span
                key={s.index}
                className="absolute h-1.5 w-[2px] -translate-x-1/2 bg-warn"
                style={{ left: `${(s.index / Math.max(1, last)) * 100}%` }}
              />
            ) : null,
          )}
        </div>
        <div className="pointer-events-none absolute inset-x-1 -top-1 flex justify-between font-mono text-[9.5px] text-faint tnum">
          <span>{slots[0]?.timestamp}</span>
          <span>{slots[last]?.timestamp}</span>
        </div>
      </div>

      <div className="flex max-w-full items-center gap-1 overflow-x-auto pb-0.5 sm:pb-0">
        <span className="mr-1 flex shrink-0 items-center gap-1 text-[11px] text-muted">
          <Zap size={11} className="text-warn" /> Surges
        </span>
        {timeline.surgeTimestamps.map((ts) => {
          const i = slots.findIndex((s) => s.timestamp === ts)
          if (i === -1) return null
          return (
            <button
              key={ts}
              type="button"
              onClick={() => onChange(i)}
              className={`h-6 shrink-0 border px-2 font-mono text-[11px] tnum transition-colors active:translate-y-px ${
                i === index
                  ? 'border-warn bg-warn-soft font-semibold text-warn-ink'
                  : 'border-line bg-surface text-ink-2 hover:border-line-strong hover:text-ink'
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
