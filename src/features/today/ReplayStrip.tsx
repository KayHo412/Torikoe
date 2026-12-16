import { useEffect, useRef, useState } from 'react'
import { Calendar, ChevronLeft, ChevronRight, Pause, Play, Zap } from 'lucide-react'
import type { TimelineResponse } from '../../api/types'

export default function ReplayStrip({
  timeline,
  index,
  onChange,
  onSelectDate,
  loading,
  dateLabel,
}: {
  timeline: TimelineResponse
  index: number
  onChange: (i: number) => void
  onSelectDate?: (date: string) => void
  loading: boolean
  dateLabel?: string
}) {
  const [playing, setPlaying] = useState(false)
  const slots = timeline.slots
  const last = slots.length - 1
  const idxRef = useRef(index)
  idxRef.current = index
  const dates = timeline.availableDates ?? []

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
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-canvas/40 px-4 py-2.5 sm:px-5">
      <div className="flex flex-wrap items-center gap-1">
        {dates.length > 1 && onSelectDate && (
          <div className="mr-1.5 inline-flex items-center border border-line bg-surface" role="group" aria-label="Replay date">
            <span className="inline-flex h-7 items-center px-1.5 text-muted" aria-hidden="true">
              <Calendar size={12} strokeWidth={1.8} />
            </span>
            {dates.map((d) => {
              const active = d.date === timeline.selectedDate
              return (
                <button
                  key={d.date}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setPlaying(false)
                    onSelectDate(d.date)
                  }}
                  className={`inline-flex h-7 items-center border-l border-line px-2 font-mono text-[11px] leading-none transition-colors active:translate-y-px ${
                    active
                      ? 'bg-forest-600 font-semibold text-white'
                      : 'bg-surface text-ink-2 hover:bg-canvas hover:text-ink'
                  }`}
                >
                  {d.label}
                </button>
              )
            })}
          </div>
        )}
        <button type="button" className={btn} disabled={index <= 0} onClick={() => step(-1)} aria-label="Previous 15 minutes">
          <ChevronLeft size={14} strokeWidth={1.8} />
          <span className="hidden sm:inline">Prev</span>
        </button>
        <div className={`flex h-7 min-w-[92px] items-center justify-center px-2 ${loading ? 'animate-shimmer' : ''}`}>
          <span className="font-mono text-[14.5px] font-semibold leading-none tracking-tight tnum text-ink">{slots[index]?.timestamp ?? '—'}</span>
          <span className="ml-1 font-mono text-[10px] leading-none text-muted">EET</span>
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
        {dates.length <= 1 && dateLabel && (
          <span className="ml-2 hidden font-mono text-[11px] leading-none text-muted xl:inline">{dateLabel}</span>
        )}
      </div>

      {/* Centered range slider with clean inline start/end timestamps & on-track surge notches */}
      <div className="flex min-w-[180px] flex-1 items-center gap-2.5">
        <span className="shrink-0 font-mono text-[10px] leading-none text-faint tnum">{slots[0]?.timestamp}</span>
        <div className="relative flex h-7 flex-1 items-center">
          <div className="pointer-events-none absolute inset-x-[6px] top-1/2 z-0 h-2 -translate-y-1/2">
            {slots.map((s) =>
              s.alertCount > 0 && s.index !== index ? (
                <span
                  key={s.index}
                  className="absolute top-1/2 h-2 w-[3px] -translate-x-1/2 -translate-y-1/2 bg-warn"
                  style={{ left: `${(s.index / Math.max(1, last)) * 100}%` }}
                />
              ) : null,
            )}
          </div>
          <input
            type="range"
            min={0}
            max={last}
            value={index}
            onChange={(e) => onChange(Number(e.target.value))}
            aria-label="Replay time"
            aria-valuetext={slots[index]?.timestamp}
            className="range relative z-10"
            style={{
              ['--range-pct' as string]: `${(index / Math.max(1, last)) * 100}%`,
              ['--range-fill' as string]: 'var(--color-forest-600)',
              ['--range-thumb' as string]: (slots[index]?.alertCount ?? 0) > 0 ? 'var(--color-warn)' : 'var(--color-forest-600)',
            }}
          />
        </div>
        <span className="shrink-0 font-mono text-[10px] leading-none text-faint tnum">{slots[last]?.timestamp}</span>
      </div>

      <div className="flex max-w-full items-center gap-1 overflow-x-auto pb-0.5 sm:pb-0">
        <span className="mr-1 flex shrink-0 items-center gap-1 text-[11px] leading-none text-muted">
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
              className={`inline-flex h-6 shrink-0 items-center border px-2 font-mono text-[11px] leading-none tnum transition-colors active:translate-y-px ${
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
