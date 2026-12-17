import { useEffect, useState } from 'react'
import { Activity, Database, SlidersHorizontal, X } from 'lucide-react'
import TodayView from './features/today/TodayView'
import SandboxView from './features/sandbox/SandboxView'
import DataSourcesView from './features/sources/DataSourcesView'
import ApiModeBadge from './components/ui/ApiModeBadge'

type View = 'today' | 'sandbox'

const NAV: Array<{ id: View; label: string; Icon: typeof Activity }> = [
  { id: 'today', label: "Today's Data", Icon: Activity },
  { id: 'sandbox', label: 'What-If Sandbox', Icon: SlidersHorizontal },
]

export default function App() {
  const [view, setView] = useState<View>('today')
  const [sources, setSources] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    if (!sources) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setSources(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [sources])

  const sim = view === 'sandbox'

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header
        className={`sticky top-0 z-30 border-b transition-colors duration-200 ${
          sim ? 'border-white/10 bg-[#1B2744] text-white' : 'border-white/10 bg-[#14231F] text-white'
        }`}
      >
        <div className="mx-auto flex h-13 max-w-[1640px] items-center gap-3 px-3 sm:gap-4 sm:px-6">
          <span className="shrink-0 font-display text-[19px] font-bold tracking-[-0.02em] text-white">
            Torikoe
          </span>

          <span className="h-4 w-px bg-white/15" aria-hidden />

          <nav className="flex items-center gap-1" aria-label="Workspace">
            {NAV.map(({ id, label, Icon }) => {
              const active = id === view
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setView(id)}
                  aria-current={active ? 'page' : undefined}
                  aria-label={label}
                  title={label}
                  className={`inline-flex h-8 w-8 items-center justify-center gap-1.5 rounded-[6px] text-[13px] font-medium transition-colors sm:w-auto sm:px-3 ${
                    active
                      ? 'bg-white/14 font-semibold text-white'
                      : 'text-white/65 hover:bg-white/7 hover:text-white'
                  }`}
                >
                  <Icon size={15} strokeWidth={1.8} aria-hidden />
                  <span className="hidden sm:inline">{label}</span>
                </button>
              )
            })}
          </nav>

          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            {!sim && (
              <>
                <div className="flex items-center md:hidden">
                  <ApiModeBadge onDark compact />
                </div>
                <div className="hidden md:flex md:items-center">
                  <ApiModeBadge onDark />
                </div>
              </>
            )}
            <button
              type="button"
              onClick={() => setSources(true)}
              aria-label="Sensor data"
              title="Sensor data"
              className="inline-flex h-8 w-8 items-center justify-center gap-1.5 rounded-[6px] border border-white/15 bg-white/6 text-[12.5px] font-medium text-white/90 transition-colors hover:bg-white/14 hover:text-white sm:w-auto sm:px-3"
            >
              <Database size={14} strokeWidth={1.75} className="text-white/80" />
              <span className="hidden sm:inline">Sensor data</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1640px] px-3 py-3 sm:px-5 sm:py-4">
        {view === 'today' ? <TodayView reloadKey={reloadKey} /> : <SandboxView reloadKey={reloadKey} />}
      </main>

      {sources && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/45 p-3 sm:p-6 md:p-10"
          onClick={() => setSources(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Sensor data and methodology"
            className="w-full max-w-5xl overflow-hidden rounded-[10px] border border-line-strong bg-surface"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
              <div className="flex items-center gap-2">
                <Database size={15} strokeWidth={1.75} className="text-muted" />
                <h2 className="font-display text-[16px] font-semibold tracking-[-0.01em] text-ink">
                  Sensor data and methodology
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSources(false)}
                aria-label="Close"
                className="grid h-7 w-7 place-items-center rounded-[6px] text-muted hover:bg-canvas hover:text-ink"
              >
                <X size={15} />
              </button>
            </div>
            <div className="p-5">
              <DataSourcesView onReloaded={() => setReloadKey((k) => k + 1)} />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
