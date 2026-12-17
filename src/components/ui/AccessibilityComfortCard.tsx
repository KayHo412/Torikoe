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
  smooth: {
    label: 'Smooth',
    fi: 'Esteetön / sujuva',
    cls: 'text-forest-700',
    badgeCls: 'border-forest-200 bg-forest-50 text-forest-700',
  },
  caution: {
    label: 'Caution',
    fi: 'Ruuhkaa / varovaisuus',
    cls: 'text-warn-ink',
    badgeCls: 'border-warn/25 bg-warn-soft text-warn-ink',
  },
  difficult: {
    label: 'Difficult',
    fi: 'Haastava kulku',
    cls: 'text-danger',
    badgeCls: 'border-danger/25 bg-danger-soft text-danger',
  },
} as const

const COMFORT_STYLE = {
  comfortable: { label: 'Comfortable', fi: 'Miellyttävä', cls: 'text-forest-700' },
  chilly: { label: 'Chilly', fi: 'Viileä', cls: 'text-warn-ink' },
  harsh: { label: 'Harsh', fi: 'Kova pakkasviima', cls: 'text-danger' },
} as const

const EN_ENTRANCE_NAME: Record<string, string> = {
  'northwest-entrance': 'Northwest Entrance (Kauppakatu)',
  'northeast-entrance': 'Northeast Entrance (Vanha kirkko)',
  'southeast-entrance': 'Southeast Entrance (Hämeenkatu)',
  'southwest-entrance': 'Southwest Entrance (Raatihuone)',
}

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
  simulated = false,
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
  const isFi = lang === 'fi'

  const recommendedDisplay = summary.recommendedEntrance
    ? isFi
      ? (FI_ENTRANCE_NAME[summary.recommendedEntrance.areaId] ?? summary.recommendedEntrance.areaName)
      : (EN_ENTRANCE_NAME[summary.recommendedEntrance.areaId] ?? summary.recommendedEntrance.areaName)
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

  const signCopy = isFi
    ? {
        title: 'Tampereen Joulutori, Keskustori',
        subtitle: simulated ? 'Simuloitu opastetaulu' : 'Digitaalinen opastetaulu',
        feels: `Tuntuu ${fmt1(chill)}°, ${fmt1(wind)} m/s`,
        heroLabel: 'Rauhallisin sisäänkäynti',
        passLabel: pass.fi,
        slippery: `Liukas pinta (${fmt1(temp)} °C)`,
        harshCold: 'Kova pakkanen',
        windy: `Tuulista (${fmt1(wind)} m/s)`,
        clear: 'Turvallinen kulku',
        noticeHeading: 'Opasteteksti',
        close: 'Sulje',
      }
    : {
        title: 'Tampere Christmas Market, Keskustori',
        subtitle: simulated ? 'Simulated entrance display' : 'Digital entrance display',
        feels: `Feels ${fmt1(chill)}°, ${fmt1(wind)} m/s`,
        heroLabel: 'Calmest entrance',
        passLabel: pass.label,
        slippery: `Slippery (${fmt1(temp)} °C)`,
        harshCold: 'Harsh cold',
        windy: `Windy (${fmt1(wind)} m/s)`,
        clear: 'Clear walkways',
        noticeHeading: 'Visitor notice',
        close: 'Close',
      }

  return (
    <section className="flex flex-col gap-3 px-4 py-3.5 sm:px-5">
      <div className="flex items-center gap-2">
        <Accessibility size={15} strokeWidth={1.8} className="text-muted" />
        <h2 className="font-display text-[15px] font-semibold tracking-[-0.01em] text-ink">
          Visitor entry guidance
        </h2>
      </div>

      {/* Clean open typographic metrics */}
      <div className="grid grid-cols-2 gap-3 border-y border-line py-2.5 sm:grid-cols-3 sm:gap-4">
        <div>
          <div className="text-[11.5px] font-medium text-muted">Stroller and mobility</div>
          <div className={`mt-0.5 text-[14px] font-semibold ${pass.cls}`}>{pass.label}</div>
        </div>
        <div>
          <div className="flex items-center gap-1 text-[11.5px] font-medium text-muted">
            <ThermometerSnowflake size={12} className="text-faint" /> Queue comfort
          </div>
          <div className={`mt-0.5 text-[14px] font-semibold ${comfort.cls}`}>{comfort.label}</div>
        </div>
        <div className="col-span-2 min-w-0 sm:col-span-1">
          <div className="flex items-center gap-1 text-[11.5px] font-medium text-muted">
            <MapPin size={12} className="text-faint" /> Calmest entrance
          </div>
          <div className="mt-0.5 truncate text-[14px] font-semibold text-ink">
            {summary.recommendedEntrance?.areaName ?? '—'}
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <div className="text-[11.5px] font-medium text-muted">
            Draft notice ({isFi ? 'Finnish' : 'English'}, requires staff approval)
          </div>
          <p className="mt-0.5 max-w-[72ch] text-[13px] leading-snug text-ink-2">“{activeNotice}”</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setSignOpen(true)}
            className="inline-flex h-8 items-center justify-center gap-1.5 rounded-[6px] border border-line-strong bg-surface px-3 text-[12.5px] font-medium text-ink transition-colors hover:border-ink hover:bg-canvas"
          >
            <Monitor size={13} />
            Preview sign
          </button>
          <button
            type="button"
            onClick={copyNotice}
            className="inline-flex h-8 items-center justify-center gap-1.5 rounded-[6px] border border-line-strong bg-surface px-3 text-[12.5px] font-medium text-ink transition-colors hover:bg-canvas"
          >
            {copied ? <Check size={13} className="text-forest-600" /> : <Copy size={13} />}
            {copied ? 'Copied' : 'Copy notice'}
          </button>
        </div>
      </div>

      {/* Digital Entrance Sign Preview Modal — themed to match Today's Data (spruce) or Sandbox (twilight) */}
      {signOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Keskustori digital entrance sign preview"
          onClick={() => setSignOpen(false)}
        >
          <div
            className="w-full max-w-[620px] overflow-hidden rounded-[10px] border border-line-strong bg-surface text-ink"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Neutral charcoal grey header band */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 bg-[#2B3338] px-4 py-3 text-white sm:px-5 sm:py-3.5">
              <div className="min-w-0">
                <div className="font-display text-[15px] font-bold tracking-[-0.01em] text-white sm:text-[16px]">
                  {signCopy.title}
                </div>
                <div className="mt-0.5 text-[12px] text-white/65">{signCopy.subtitle}</div>
              </div>
              <div className="flex items-center gap-2 sm:gap-2.5">
                <div
                  className="inline-flex rounded-[6px] border border-white/15 bg-white/8 p-0.5"
                  role="group"
                  aria-label="Sign language"
                >
                  {(['en', 'fi'] as const).map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setLang(code)}
                      aria-pressed={lang === code}
                      className={`h-6 rounded-[4px] px-2.5 text-[11px] font-semibold uppercase leading-none transition-colors ${
                        lang === code ? 'bg-white text-ink' : 'text-white/75 hover:text-white'
                      }`}
                    >
                      {code}
                    </button>
                  ))}
                </div>
                {temp !== null && (
                  <div className="rounded-[6px] border border-white/15 bg-white/8 px-2.5 py-1 text-right">
                    <div className="font-display text-[14px] font-bold leading-none tnum text-white sm:text-[15px]">
                      {fmt1(temp)} °C
                    </div>
                    <div className="mt-0.5 text-[10px] leading-none tnum text-white/70">{signCopy.feels}</div>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setSignOpen(false)}
                  aria-label="Close sign preview"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-white/15 text-white/80 hover:bg-white/12 hover:text-white"
                >
                  <X size={15} />
                </button>
              </div>
            </div>

            {/* Recommended entrance hero callout */}
            <div className="border-b border-line px-4 py-4 sm:px-5 sm:py-5">
              <div
                className={`flex items-center gap-1.5 text-[12px] font-semibold ${
                  simulated ? 'text-sim' : 'text-forest-700'
                }`}
              >
                <MapPin size={13} />
                {signCopy.heroLabel}
              </div>
              <div className="mt-1.5 font-display text-[22px] font-bold leading-tight tracking-[-0.02em] text-ink sm:text-[26px]">
                {recommendedDisplay}
              </div>

              {/* Status badges in dashboard semantic palette */}
              <div className="mt-4 flex flex-wrap gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-medium ${pass.badgeCls}`}
                >
                  <Accessibility size={13} />
                  {signCopy.passLabel}
                </span>

                {isSlippery && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-warn/25 bg-warn-soft px-3 py-1 text-[12px] font-medium text-warn-ink">
                    <AlertTriangle size={13} />
                    {signCopy.slippery}
                  </span>
                )}

                {summary.queueComfort === 'harsh' && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-sim/25 bg-sim-soft px-3 py-1 text-[12px] font-medium text-sim-ink">
                    <ThermometerSnowflake size={13} />
                    {signCopy.harshCold}
                  </span>
                )}

                {isWindy && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-warn/25 bg-warn-soft px-3 py-1 text-[12px] font-medium text-warn-ink">
                    <Wind size={13} />
                    {signCopy.windy}
                  </span>
                )}

                {!isSlippery && summary.strollerPassability === 'smooth' && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-forest-200 bg-forest-50 px-3 py-1 text-[12px] font-medium text-forest-700">
                    <ShieldCheck size={13} />
                    {signCopy.clear}
                  </span>
                )}
              </div>
            </div>

            {/* Single-language visitor notice body */}
            <div className="px-4 py-3.5 sm:px-5 sm:py-4">
              <div className="text-[11.5px] font-medium text-muted">{signCopy.noticeHeading}</div>
              <p className="mt-1.5 text-[14.5px] font-medium leading-relaxed text-ink">{activeNotice}</p>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-end border-t border-line bg-canvas/70 px-4 py-3 sm:px-5">
              <button
                type="button"
                onClick={() => setSignOpen(false)}
                className="inline-flex h-7 items-center rounded-[6px] bg-[#2B3338] px-3 text-[12px] font-semibold text-white hover:bg-[#1F262A]"
              >
                {signCopy.close}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
