import { useEffect, useState } from 'react'
import {
  Accessibility,
  AlertTriangle,
  Check,
  Copy,
  MapPin,
  Monitor,
  ShieldCheck,
  ThermometerSnowflake,
  Wind,
  X,
} from 'lucide-react'
import type { AccessibilityComfortSummary, WeatherSnapshot } from '../../api/types'
import { fmt1 } from '../../lib/format'

const PASSABILITY_STYLE = {
  smooth: { label: 'Smooth', fi: 'Esteetön / sujuva', cls: 'text-forest-700' },
  caution: { label: 'Caution', fi: 'Ruuhkaa / varovaisuus', cls: 'text-warn-ink' },
  difficult: { label: 'Difficult', fi: 'Haastava kulku', cls: 'text-danger' },
} as const

const COMFORT_STYLE = {
  comfortable: { label: 'Comfortable', fi: 'Miellyttävä', cls: 'text-forest-700' },
  chilly: { label: 'Chilly', fi: 'Viileä', cls: 'text-warn-ink' },
  harsh: { label: 'Harsh', fi: 'Kova pakkasviima', cls: 'text-danger' },
} as const

const FI_ENTRANCE_NAME: Record<string, string> = {
  'northwest-entrance': 'Luoteissisäänkäynti (Kauppakatu)',
  'northeast-entrance': 'Koillissisäänkäynti (Vanha kirkko)',
  'southeast-entrance': 'Kaakkoissisäänkäynti (Hämeenkatu)',
  'southwest-entrance': 'Lounaissisäänkäynti (Raatihuone)',
}

function fallbackFiNotice(summary: AccessibilityComfortSummary): string {
  if (summary.recommendedEntrance) {
    const fiEntry = FI_ENTRANCE_NAME[summary.recommendedEntrance.areaId] ?? summary.recommendedEntrance.areaName
    return `Sujuvin kulku lastenvaunuilla ja apuvälineillä: ${fiEntry}.`
  }
  return 'Kaikki seuratut Joulutorin sisäänkäynnit vetävät tällä hetkellä sujuvasti.'
}

export default function AccessibilityComfortCard({
  summary,
  weather,
}: {
  summary: AccessibilityComfortSummary
  weather?: WeatherSnapshot | null
  simulated?: boolean
}) {
  const [lang, setLang] = useState<'en' | 'fi'>('en')
  const [copied, setCopied] = useState(false)
  const [signOpen, setSignOpen] = useState(false)

  const pass = PASSABILITY_STYLE[summary.strollerPassability]
  const comfort = COMFORT_STYLE[summary.queueComfort]
  const fiNotice = summary.staffNoticeDraftFi ?? fallbackFiNotice(summary)
  const activeNotice = lang === 'fi' ? fiNotice : summary.staffNoticeDraft
  const fiRecommended = summary.recommendedEntrance
    ? (FI_ENTRANCE_NAME[summary.recommendedEntrance.areaId] ?? summary.recommendedEntrance.areaName)
    : '—'

  const hasWeather = Boolean(weather && weather.source !== 'unavailable')
  const temp = hasWeather ? (weather?.temperatureC ?? null) : null
  const wind = hasWeather ? (weather?.windSpeedMs ?? null) : null
  const chill = hasWeather ? (weather?.windChillC ?? temp) : null
  const isSlippery = temp !== null && temp >= -3 && temp <= 2
  const isWindy = wind !== null && wind >= 6

  useEffect(() => {
    if (!signOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSignOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [signOpen])

  async function copyNotice() {
    try {
      await navigator.clipboard.writeText(activeNotice)
    } catch {
      /* clipboard blocked in headless/non-https contexts */
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  return (
    <section className="flex flex-col gap-3 px-4 py-3.5 sm:px-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Accessibility size={14} strokeWidth={1.75} className="text-muted" />
          <h2 className="font-display text-[13px] font-semibold tracking-tight text-ink">Visitor entry advisor</h2>
        </div>
        <div className="inline-flex border border-line-strong bg-canvas" role="group" aria-label="Notice language">
          {(['en', 'fi'] as const).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => setLang(code)}
              aria-pressed={lang === code}
              className={`h-6 px-2 font-mono text-[10px] font-semibold uppercase leading-none transition-colors ${
                lang === code ? 'bg-ink text-white' : 'text-muted hover:text-ink'
              }`}
            >
              {code}
            </button>
          ))}
        </div>
      </div>

      {/* Clean open typographic metrics — no nested boxes */}
      <div className="grid grid-cols-3 gap-4 border-y border-line py-2.5">
        <div>
          <div className="text-[11px] text-muted">Stroller / mobility</div>
          <div className={`mt-0.5 text-[13.5px] font-semibold ${pass.cls}`}>{pass.label}</div>
        </div>
        <div>
          <div className="flex items-center gap-1 text-[11px] text-muted">
            <ThermometerSnowflake size={11} className="text-faint" /> Queue comfort
          </div>
          <div className={`mt-0.5 text-[13.5px] font-semibold ${comfort.cls}`}>{comfort.label}</div>
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1 text-[11px] text-muted">
            <MapPin size={11} className="text-faint" /> Calmest entry
          </div>
          <div className="mt-0.5 truncate text-[13.5px] font-semibold text-ink">
            {summary.recommendedEntrance?.areaName ?? '—'}
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <div className="text-[10.5px] text-faint">
            Staff notice draft ({lang.toUpperCase()} · approval required)
          </div>
          <p className="mt-0.5 text-[12px] leading-snug text-ink-2">“{activeNotice}”</p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSignOpen(true)}
            className="inline-flex h-7 items-center justify-center gap-1.5 border border-line-strong bg-surface px-2.5 text-[11.5px] font-medium text-ink-2 transition-colors hover:border-ink hover:text-ink active:translate-y-px"
          >
            <Monitor size={12} />
            Preview sign
          </button>
          <button
            type="button"
            onClick={copyNotice}
            className="inline-flex h-7 items-center justify-center gap-1.5 border border-line-strong bg-surface px-2.5 text-[11.5px] font-medium text-ink transition-colors hover:bg-canvas active:translate-y-px"
          >
            {copied ? <Check size={12} className="text-forest-600" /> : <Copy size={12} />}
            {copied ? 'Copied' : 'Copy notice'}
          </button>
        </div>
      </div>

      {/* Digital Entrance Sign Preview Modal (Keskustori public display mockup) */}
      {signOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Keskustori digital entrance sign preview"
          onClick={() => setSignOpen(false)}
        >
          <div
            className="w-full max-w-[600px] border border-ink bg-[#121a17] text-[#f3f5f3]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Sign top bar */}
            <div className="flex items-center justify-between border-b border-white/15 px-5 py-3">
              <div>
                <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-forest-300">
                  Tampereen Joulutori · Keskustori
                </div>
                <div className="mt-0.5 text-[11px] text-white/60">
                  Digital entrance display preview · Opastetaulu
                </div>
              </div>
              <div className="flex items-center gap-3">
                {temp !== null && (
                  <div className="border border-white/15 bg-white/5 px-2.5 py-1 text-right font-mono">
                    <div className="text-[13px] font-semibold leading-none tnum text-white">{fmt1(temp)} °C</div>
                    <div className="mt-0.5 text-[9.5px] leading-none tnum text-white/60">
                      feels {fmt1(chill)}° · {fmt1(wind)} m/s
                    </div>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setSignOpen(false)}
                  aria-label="Close sign preview"
                  className="inline-flex h-7 w-7 items-center justify-center border border-white/15 text-white/70 hover:bg-white/10 hover:text-white"
                >
                  <X size={14} />
                </button>
              </div>
            </div>

            {/* Recommended entrance hero callout */}
            <div className="border-b border-white/15 px-5 py-5">
              <div className="flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.12em] text-forest-300">
                <MapPin size={12} />
                Rauhallisin sisäänkäynti · Calmest entrance
              </div>
              <div className="mt-2 font-display text-[24px] font-bold leading-tight text-white">
                {fiRecommended}
              </div>
              {summary.recommendedEntrance && (
                <div className="mt-0.5 font-mono text-[12px] text-white/65">
                  {summary.recommendedEntrance.areaName}
                </div>
              )}

              {/* Bilingual status badges */}
              <div className="mt-4 flex flex-wrap gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 border px-2.5 py-1 font-mono text-[11px] font-medium ${
                    summary.strollerPassability === 'smooth'
                      ? 'border-forest-400/40 bg-forest-500/20 text-forest-200'
                      : summary.strollerPassability === 'caution'
                        ? 'border-amber-400/40 bg-amber-500/20 text-amber-200'
                        : 'border-red-400/40 bg-red-500/20 text-red-200'
                  }`}
                >
                  <Accessibility size={13} />
                  {pass.fi} · {pass.label}
                </span>

                {isSlippery && (
                  <span className="inline-flex items-center gap-1.5 border border-amber-400/40 bg-amber-500/20 px-2.5 py-1 font-mono text-[11px] font-medium text-amber-200">
                    <AlertTriangle size={13} />
                    Liukas pinta · Slippery ({fmt1(temp)} °C)
                  </span>
                )}

                {summary.queueComfort === 'harsh' && (
                  <span className="inline-flex items-center gap-1.5 border border-sky-400/40 bg-sky-500/20 px-2.5 py-1 font-mono text-[11px] font-medium text-sky-200">
                    <ThermometerSnowflake size={13} />
                    Kova pakkanen · Harsh cold
                  </span>
                )}

                {isWindy && (
                  <span className="inline-flex items-center gap-1.5 border border-amber-400/40 bg-amber-500/20 px-2.5 py-1 font-mono text-[11px] font-medium text-amber-200">
                    <Wind size={13} />
                    Tuulista · Windy ({fmt1(wind)} m/s)
                  </span>
                )}

                {!isSlippery && summary.strollerPassability === 'smooth' && (
                  <span className="inline-flex items-center gap-1.5 border border-forest-400/40 bg-forest-500/20 px-2.5 py-1 font-mono text-[11px] font-medium text-forest-200">
                    <ShieldCheck size={13} />
                    Turvallinen kulku · Clear walkways
                  </span>
                )}
              </div>
            </div>

            {/* Bilingual message body */}
            <div className="space-y-3 px-5 py-4">
              <div>
                <div className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-white/45">Suomi</div>
                <p className="mt-1 text-[14px] font-medium leading-snug text-white">{fiNotice}</p>
              </div>
              <div className="border-t border-white/10 pt-3">
                <div className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-white/45">English</div>
                <p className="mt-1 text-[13px] leading-snug text-white/80">{summary.staffNoticeDraft}</p>
              </div>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between border-t border-white/15 bg-black/25 px-5 py-2.5 font-mono text-[10px] text-white/50">
              <span>TORIKOE · Privacy-first sensor count guidance (no cameras / PII)</span>
              <button
                type="button"
                onClick={() => setSignOpen(false)}
                className="border border-white/20 px-2.5 py-1 text-[10.5px] font-medium text-white hover:bg-white/10"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
