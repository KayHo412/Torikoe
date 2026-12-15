import { useEffect, useState } from 'react'
import { Database, X } from 'lucide-react'
import TodayView from './features/today/TodayView'
import SandboxView from './features/sandbox/SandboxView'
import DataSourcesView from './features/sources/DataSourcesView'
import ApiModeBadge from './components/ui/ApiModeBadge'

type View = 'today' | 'sandbox'

const NAV: Array<{ id: View; label: string; sub: string; glyph: string }> = [
  { id: 'today', label: "Today's Data", sub: 'Reality Twin CSV replay', glyph: '◫' },
  { id: 'sandbox', label: 'What-If Sandbox', sub: 'Interactive jury simulator', glyph: '◈' },
]

function Logo() {
  return (
    <svg viewBox="0 0 32 32" className="h-7 w-7 shrink-0" aria-hidden>
      <rect width="32" height="32" rx="9" fill="#1f5a43" />
      <path d="M8 21 h16" stroke="#b4d3c2" strokeWidth="2" strokeLinecap="round" />
      <path d="M10 17 q6 -9 12 0" stroke="#fff" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <circle cx="16" cy="11" r="1.8" fill="#e6b75c" />
    </svg>
  )
}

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
    <div className={`min-h-screen md:flex ${sim ? 'bg-[#f3f4f8]' : 'bg-canvas'} transition-colors duration-500`}>
      <aside className="sticky top-0 z-30 flex shrink-0 items-center gap-3 border-b border-line bg-surface/95 px-3 py-2 backdrop-blur md:h-screen md:w-[208px] md:flex-col md:items-stretch md:border-b-0 md:border-r md:px-3 md:py-4">
        <div className="flex items-center gap-2.5 md:mb-6 md:px-1">
          <Logo />
          <div>
            <div className="font-display text-[16px] font-bold leading-none tracking-tight">Torikoe</div>
            <div className="mt-0.5 text-[10.5px] text-muted max-md:hidden">Keskustori · Joulutori</div>
          </div>
        </div>

        <nav className="flex flex-1 gap-1 md:flex-none md:flex-col" aria-label="Workspace">
          <div className="mb-1 px-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-faint max-md:hidden">Workspace</div>
          {NAV.map((n) => {
            const active = n.id === view
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => setView(n.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors ${
                  active ? (n.id === 'sandbox' ? 'bg-sim text-white' : 'bg-forest-600 text-white') : 'text-ink-2 hover:bg-canvas'
                }`}
              >
                <span className="w-4 text-center text-[16px] leading-none" aria-hidden>
                  {n.glyph}
                </span>
                <span className="min-w-0">
                  <span className="block text-[13px] font-semibold leading-tight">{n.label}</span>
                  <span className={`block truncate text-[10.5px] max-md:hidden ${active ? 'text-white/70' : 'text-faint'}`}>{n.sub}</span>
                </span>
              </button>
            )
          })}
        </nav>

        <div className="mt-auto space-y-2 max-md:hidden">
          <button
            type="button"
            onClick={() => setSources(true)}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12px] font-medium text-muted hover:bg-canvas hover:text-ink"
          >
            <Database size={13} /> Data Sources
          </button>
          <div className="px-1">
            <ApiModeBadge />
          </div>
          <p className="px-2 text-[10px] leading-snug text-faint">City of Tampere · Reality Twin sensors</p>
        </div>
      </aside>

      <main className="min-w-0 flex-1">
        <div className="mx-auto max-w-[1680px] px-4 py-3 lg:px-5">
          {view === 'today' ? <TodayView reloadKey={reloadKey} /> : <SandboxView reloadKey={reloadKey} />}
        </div>
      </main>

      {sources && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/30 p-4 backdrop-blur-sm md:p-10" onClick={() => setSources(false)}>
          <div role="dialog" aria-modal="true" aria-label="Data sources" className="w-full max-w-5xl rounded-2xl bg-canvas p-5 shadow-lift" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-[18px] font-semibold">Data Sources</h2>
              <button type="button" onClick={() => setSources(false)} aria-label="Close" className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-white hover:text-ink">
                <X size={16} />
              </button>
            </div>
            <DataSourcesView onReloaded={() => setReloadKey((k) => k + 1)} />
          </div>
        </div>
      )}
    </div>
  )
}
