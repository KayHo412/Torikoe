import { useEffect, useState } from 'react'
import { Activity, Compass, Database, SlidersHorizontal, X } from 'lucide-react'
import TodayView from './features/today/TodayView'
import SandboxView from './features/sandbox/SandboxView'
import DataSourcesView from './features/sources/DataSourcesView'
import ApiModeBadge from './components/ui/ApiModeBadge'

type View = 'today' | 'sandbox'

const NAV: Array<{ id: View; label: string; shortLabel: string; Icon: typeof Activity }> = [
  { id: 'today', label: "Today's Data", shortLabel: 'Today', Icon: Activity },
  { id: 'sandbox', label: 'What-If Sandbox', shortLabel: 'Sandbox', Icon: SlidersHorizontal },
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
    <div className="min-h-screen bg-surface text-ink">
      {/* Single unified 48px responsive top navigation bar — frees 216px of horizontal workspace */}
      <header className="sticky top-0 z-30 border-b border-line bg-surface">
        <div className="mx-auto flex h-12 max-w-[1680px] items-center gap-3 px-3 sm:px-5">
          <div className="flex shrink-0 items-center gap-2">
            <span className={`grid h-6 w-6 place-items-center text-white ${sim ? 'bg-sim' : 'bg-forest-600'}`}>
              <Compass size={14} strokeWidth={2} />
            </span>
            <span className="font-display text-[14px] font-bold tracking-tight">TORIKOE</span>
            <span className="hidden font-mono text-[10px] uppercase tracking-[0.06em] text-faint sm:inline">
              Keskustori
            </span>
          </div>

          <span className="h-4 w-px bg-line" aria-hidden />

          <nav className="flex h-full items-stretch gap-1" aria-label="Workspace">
            {NAV.map(({ id, label, shortLabel, Icon }) => {
              const active = id === view
              const activeCls =
                id === 'sandbox'
                  ? 'border-sim text-sim-ink'
                  : 'border-forest-600 text-forest-800'
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setView(id)}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex items-center gap-1.5 border-b-2 px-2.5 text-[12.5px] font-medium transition-colors sm:px-3 ${
                    active ? `${activeCls} font-semibold` : 'border-transparent text-muted hover:text-ink'
                  }`}
                >
                  <Icon size={14} strokeWidth={1.75} aria-hidden />
                  <span className="hidden sm:inline">{label}</span>
                  <span className="sm:hidden">{shortLabel}</span>
                </button>
              )
            })}
          </nav>

          <div className="ml-auto flex items-center gap-3">
            {sim ? (
              <span className="hidden font-mono text-[10.5px] font-medium uppercase tracking-[0.06em] text-sim-ink md:inline">
                Simulation mode
              </span>
            ) : (
              <div className="hidden md:block">
                <ApiModeBadge />
              </div>
            )}
            <button
              type="button"
              onClick={() => setSources(true)}
              className="inline-flex h-7 items-center gap-1.5 border border-line bg-surface px-2.5 text-[12px] font-medium text-ink-2 transition-colors hover:border-line-strong hover:bg-canvas hover:text-ink active:translate-y-px"
            >
              <Database size={13} strokeWidth={1.75} className="text-muted" />
              <span className="hidden sm:inline">Data Sources</span>
              <span className="sm:hidden">Data</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1680px]">
        {view === 'today' ? <TodayView reloadKey={reloadKey} /> : <SandboxView reloadKey={reloadKey} />}
      </main>

      {sources && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/40 p-3 sm:p-6 md:p-10" onClick={() => setSources(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Data sources"
            className="w-full max-w-5xl border border-line-strong bg-surface"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-line px-5 py-3">
              <div className="flex items-center gap-2">
                <Database size={14} strokeWidth={1.75} className="text-muted" />
                <h2 className="font-display text-[14.5px] font-semibold tracking-tight">Data Sources & Provenance</h2>
              </div>
              <button
                type="button"
                onClick={() => setSources(false)}
                aria-label="Close"
                className="grid h-7 w-7 place-items-center text-muted hover:bg-canvas hover:text-ink"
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
