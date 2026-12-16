import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence } from 'motion/react'
import { Bell, Bot, ChevronDown, Eye, EyeOff, Info, ShieldCheck, SlidersHorizontal } from 'lucide-react'
import { api } from '../../api/client'
import type {
  AreaOverride,
  DashboardResponse,
  MicroClimateOverride,
  SandboxPreset,
  SimulateResponse,
  TimelineResponse,
  TransitOverride,
  WeatherOverride,
} from '../../api/types'
import { SEVERITY_RANK, isCorridor } from '../../lib/format'
import AccessibilityComfortCard from '../../components/ui/AccessibilityComfortCard'
import MicroClimatePanel from '../../components/ui/MicroClimatePanel'
import KeskustoriMap, { MapLegend } from '../../components/map/KeskustoriMap'
import { AdvisoryItem, AlertCard } from '../today/AlertsPanel'
import ScenarioPicker from './ScenarioPicker'
import ScenarioControls from './ScenarioControls'
import ComparisonStrip from './ComparisonStrip'
import ProjectionChart from './ProjectionChart'
import RobotPreview from './RobotPreview'
import { planRobot } from './robotLogic'

export default function SandboxView({ reloadKey = 0 }: { reloadKey?: number }) {
  const [presets, setPresets] = useState<SandboxPreset[]>([])
  const [timeline, setTimeline] = useState<TimelineResponse | null>(null)
  const [presetId, setPresetId] = useState<string | null>(null)
  const [modified, setModified] = useState(false)
  const [base, setBase] = useState<string | null>(null)
  const [areaOverrides, setAreaOverrides] = useState<Record<string, AreaOverride>>({})
  const [weatherOverrides, setWeatherOverrides] = useState<WeatherOverride>({})
  const [transitOverrides, setTransitOverrides] = useState<TransitOverride>({})
  const [microClimateOverrides, setMicroClimateOverrides] = useState<MicroClimateOverride>({})
  const [focused, setFocused] = useState<string | null>(null)
  const [showRobot, setShowRobot] = useState(true)
  const [controlsOpenMobile, setControlsOpenMobile] = useState(false)
  const [baseline, setBaseline] = useState<DashboardResponse | null>(null)
  const [sim, setSim] = useState<SimulateResponse | null>(null)
  const [pending, setPending] = useState(false)
  const baselineCache = useRef(new Map<string, DashboardResponse>())
  const req = useRef(0)

  const applyPreset = useCallback((p: SandboxPreset, fallbackBase?: string) => {
    setPresetId(p.id)
    setModified(false)
    setBase((b) => p.baseTimestamp ?? b ?? fallbackBase ?? '')
    setAreaOverrides(p.areaOverrides ?? {})
    setWeatherOverrides(p.weatherOverrides ?? {})
    setTransitOverrides(p.transitOverrides ?? {})
    setMicroClimateOverrides(p.microClimateOverrides ?? {})
    const first = Object.keys(p.areaOverrides ?? {})[0]
    if (first) setFocused(first)
  }, [])

  useEffect(() => {
    baselineCache.current.clear()
    Promise.all([api.presets(), api.timeline()]).then(([pr, tl]) => {
      setPresets(pr.presets)
      setTimeline(tl)
      if (pr.presets[0]) applyPreset(pr.presets[0], tl.defaultTimestamp)
      else setBase(tl.defaultTimestamp)
    })
  }, [applyPreset, reloadKey])

  useEffect(() => {
    if (!base) return
    const hit = baselineCache.current.get(base)
    if (hit) return setBaseline(hit)
    api.dashboardAt(base, { sandboxBaseline: true }).then((d) => {
      baselineCache.current.set(base, d)
      setBaseline(d)
    })
  }, [base])

  useEffect(() => {
    if (!base) return
    setPending(true)
    const id = ++req.current
    const t = setTimeout(() => {
      api
        .simulate({
          baseTimestamp: base,
          presetId: modified ? undefined : (presetId ?? undefined),
          areaOverrides,
          weatherOverrides,
          transitOverrides,
          microClimateOverrides,
        })
        .then((r) => id === req.current && setSim(r))
        .finally(() => id === req.current && setPending(false))
    }, 150)
    return () => clearTimeout(t)
  }, [base, presetId, modified, areaOverrides, weatherOverrides, transitOverrides, microClimateOverrides])

  const corridors = useMemo(() => (baseline?.areas ?? []).filter(isCorridor), [baseline])
  const plan = useMemo(
    () => (sim && baseline ? planRobot(sim.areas, baseline.areas, sim.alerts, sim.weather, sim.transit) : null),
    [sim, baseline],
  )

  if (!timeline || !base || !baseline || !sim || !plan) {
    return (
      <div className="divide-y divide-line bg-surface">
        {[48, 520].map((h, i) => (
          <div key={i} className="animate-shimmer bg-canvas/40" style={{ height: h }} />
        ))}
      </div>
    )
  }

  const mark = () => setModified(true)
  const alertKey = (a: { areaId: string; severity: string }) => `${a.areaId}|${a.severity}`
  const baseAlertKeys = new Set(baseline.alerts.map(alertKey))
  const baseAdvKeys = new Set(baseline.advisories.map((a) => `${a.category}|${a.areaId ?? ''}`))
  const alerts = sim.alerts.filter((a) => !a.resolved).sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity])

  return (
    <div className="bg-surface">
      <ScenarioPicker presets={presets} selected={presetId} modified={modified} onSelect={(p) => applyPreset(p)} />

      {/* 3-column operational console starting at xl (1280px): Controls | Map | Live Response */}
      <div className="grid grid-cols-1 divide-y divide-line border-b border-line xl:grid-cols-[248px_minmax(0,1fr)_316px] xl:divide-x xl:divide-y-0">
        {/* Column 1: Controls (collapsible on mobile/tablet, always open on xl+) */}
        <section className="bg-surface">
          <button
            type="button"
            onClick={() => setControlsOpenMobile((v) => !v)}
            className="flex w-full items-center justify-between border-b border-line px-4 py-2.5 text-left xl:pointer-events-none"
            aria-expanded={controlsOpenMobile}
          >
            <span className="flex items-center gap-2">
              <SlidersHorizontal size={13} strokeWidth={1.75} className="text-sim" />
              <span className="font-display text-[13px] font-semibold">Scenario controls</span>
            </span>
            <ChevronDown size={14} className={`text-muted transition-transform xl:hidden ${controlsOpenMobile ? 'rotate-180' : ''}`} />
          </button>
          <div className={controlsOpenMobile ? 'block' : 'hidden xl:block'}>
            <ScenarioControls
              corridors={corridors}
              areaOverrides={areaOverrides}
              onAreaOverride={(id, o) => {
                mark()
                setAreaOverrides((cur) => ({ ...cur, [id]: o }))
              }}
              weatherOverrides={weatherOverrides}
              onWeather={(w) => {
                mark()
                setWeatherOverrides(w)
              }}
              transitOverrides={transitOverrides}
              onTransit={(tr) => {
                mark()
                setTransitOverrides(tr)
              }}
              baselineTransit={baseline.transit ?? null}
              microClimateOverrides={microClimateOverrides}
              onMicroClimate={(mc) => {
                mark()
                setMicroClimateOverrides(mc)
              }}
              baselineWeather={baseline.weather}
              onReset={() => {
                setAreaOverrides({})
                setWeatherOverrides({})
                setTransitOverrides({})
                setMicroClimateOverrides({})
                setPresetId(null)
                setModified(false)
              }}
              baseTimestamp={base}
              timestamps={timeline.slots.map((s) => s.timestamp)}
              onBaseTimestamp={(ts) => {
                mark()
                setBase(ts)
              }}
              focused={focused}
              onFocus={setFocused}
            />
          </div>
        </section>

        {/* Column 2: Comparison Delta Strip + Spacious Map */}
        <div className="min-w-0 bg-surface">
          <div className={`transition-opacity ${pending ? 'opacity-75' : ''}`}>
            <ComparisonStrip c={sim.baselineComparison} />
          </div>
          <section className="flex flex-col">
            <div className="flex flex-wrap items-center gap-2 px-4 py-2">
              <h1 className="font-display text-[13px] font-semibold">Keskustori · scenario map</h1>
              <button
                type="button"
                onClick={() => setShowRobot((v) => !v)}
                aria-pressed={showRobot}
                className={`inline-flex h-6 items-center gap-1.5 border px-2 font-mono text-[10.5px] font-medium transition-colors active:translate-y-px ${
                  showRobot ? 'border-sim/40 bg-sim-soft text-sim-ink' : 'border-line bg-surface text-muted hover:border-line-strong hover:text-ink'
                }`}
              >
                <Bot size={11} />
                {showRobot ? <Eye size={10} /> : <EyeOff size={10} />}
                {showRobot ? 'Robot: On' : 'Robot: Off'}
              </button>
              <span className="ml-auto hidden font-mono text-[10.5px] text-faint sm:inline">Base {base} EET</span>
            </div>
            <div className="bg-[#f7f8fc]">
              <KeskustoriMap
                areas={sim.areas}
                alerts={sim.alerts}
                transit={sim.transit}
                mode="simulated"
                baselineAreas={baseline.areas}
                focusedAreaId={focused}
                onFocusArea={(id) => id && setFocused(id)}
                robot={showRobot ? { decision: plan.decision } : undefined}
                maxRef={Object.fromEntries(baseline.areas.map((a) => [a.id, Math.max(40, ...a.readings) * 1.3]))}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-2">
              <MapLegend sim showRobot={showRobot} />
              <span className="flex items-center gap-1 text-[10.5px] text-faint">
                <Info size={11} /> Illustrative schematic.
              </span>
            </div>
          </section>
        </div>

        {/* Column 3: Live Response — always visible right next to the map at 1280px+ */}
        <section className="flex min-h-0 flex-col bg-surface xl:max-h-[680px]">
          <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
            <div className="flex items-center gap-2">
              <Bell size={13} strokeWidth={1.75} className="text-sim" />
              <h2 className="font-display text-[13px] font-semibold">Live response</h2>
            </div>
            <span className="font-mono text-[11px] font-semibold tnum text-muted">
              {alerts.length} alert{alerts.length === 1 ? '' : 's'}
            </span>
          </div>
          <div className="scroll-thin flex-1 overflow-y-auto">
            <div>
              <AnimatePresence initial={false} mode="popLayout">
                {alerts.map((a) => (
                  <AlertCard key={a.id} alert={a} isNew={!baseAlertKeys.has(alertKey(a))} focused={focused === a.areaId} onHover={(id) => id && setFocused(id)} />
                ))}
              </AnimatePresence>
              {alerts.length === 0 && (
                <div className="flex items-center gap-2.5 border-b border-line bg-forest-50/40 px-4 py-3 text-[12px] text-ink-2">
                  <ShieldCheck size={15} className="shrink-0 text-forest-600" />
                  <span>No alerts triggered. Adjust a slider to test thresholds.</span>
                </div>
              )}
            </div>
            <div>
              <div className="border-b border-line bg-canvas/60 px-4 py-1.5 font-mono text-[9.5px] font-semibold uppercase tracking-[0.1em] text-faint">
                Advisories ({sim.advisories.length})
              </div>
              <div>
                {sim.advisories.map((a) => (
                  <AdvisoryItem key={a.id} a={a} isNew={!baseAdvKeys.has(`${a.category}|${a.areaId ?? ''}`)} />
                ))}
                {sim.advisories.length === 0 && <p className="px-4 py-3 text-[12px] text-muted">No weather, transit, or sensor advisories.</p>}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Entry Advisor + Transit & Stations */}
      {(sim.accessibility || sim.transit || (sim.weatherStations?.length ?? 0) > 0) && (
        <div className="grid grid-cols-1 divide-y divide-line border-b border-line lg:grid-cols-2 lg:divide-x lg:divide-y-0">
          {sim.accessibility && <AccessibilityComfortCard summary={sim.accessibility} simulated />}
          {(sim.transit || (sim.weatherStations?.length ?? 0) > 0) && (
            <MicroClimatePanel transit={sim.transit} weatherStations={sim.weatherStations} simulated />
          )}
        </div>
      )}

      {/* Projection + Optional Robot Preview */}
      <div className={`grid grid-cols-1 divide-y divide-line ${showRobot ? 'lg:grid-cols-[minmax(0,1fr)_420px] lg:divide-x lg:divide-y-0' : ''}`}>
        <ProjectionChart areas={sim.areas} timestamps={sim.timestamps} />
        {showRobot && <RobotPreview plan={plan} baseTimestamp={base} />}
      </div>
    </div>
  )
}
