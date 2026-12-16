import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence } from 'motion/react'
import { Bot, Eye, EyeOff, Info, ShieldCheck } from 'lucide-react'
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
import SourceTag from '../../components/ui/SourceTag'
import PageHeader, { ProvenancePill } from '../../components/ui/PageHeader'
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

  // Every change → POST /api/simulate (debounced 150 ms, stale responses dropped).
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

  const header = <PageHeader crumb="What-If Sandbox" pill={<ProvenancePill tone="sim">What-If Sandbox · Simulated scenario</ProvenancePill>} />

  if (!timeline || !base || !baseline || !sim || !plan) {
    return (
      <div className="space-y-3">
        {header}
        {[48, 560].map((h, i) => (
          <div key={i} className="animate-shimmer rounded-xl border border-line bg-surface" style={{ height: h }} />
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
    <div className="space-y-3">
      {header}
      <ScenarioPicker presets={presets} selected={presetId} modified={modified} onSelect={(p) => applyPreset(p)} />

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[264px_minmax(0,1fr)] 2xl:grid-cols-[264px_minmax(0,1fr)_330px]">
        <section className="self-start rounded-xl border border-line bg-surface p-3 shadow-card lg:row-span-2 2xl:row-span-1">
          <div className="mb-2.5 flex items-center justify-between">
            <h2 className="font-display text-[14px] font-semibold">Scenario controls</h2>
            <SourceTag source="simulated" />
          </div>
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
            simWindChill={sim.weather?.windChillC ?? null}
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
        </section>

        <div className="min-w-0 space-y-3">
          <div className={`transition-opacity ${pending ? 'opacity-75' : ''}`}>
            <ComparisonStrip c={sim.baselineComparison} />
          </div>
          <section className="rounded-xl border border-sim/20 bg-surface p-2.5 shadow-card">
            <div className="flex flex-wrap items-center gap-2 px-1.5 pb-2">
              <h2 className="font-display text-[14px] font-semibold">Simulated Keskustori</h2>
              <SourceTag source="simulated" />
              <button
                type="button"
                onClick={() => setShowRobot((v) => !v)}
                aria-pressed={showRobot}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                  showRobot ? 'border-sim/40 bg-sim-soft text-sim-ink' : 'border-line bg-white text-muted hover:text-ink'
                }`}
              >
                <Bot size={12} />
                {showRobot ? <Eye size={11} /> : <EyeOff size={11} />}
                {showRobot ? 'Robot preview: On' : 'Robot preview: Off'}
              </button>
              <span className="ml-auto text-[11px] text-faint">Base: real CSV at {base} EET (NE/SW simulated)</span>
            </div>
            <div className="overflow-hidden rounded-lg border border-sim/20 bg-[#f7f8fc]">
              <KeskustoriMap
                areas={sim.areas}
                alerts={sim.alerts}
                weather={sim.weather}
                transit={sim.transit}
                mode="simulated"
                baselineAreas={baseline.areas}
                focusedAreaId={focused}
                onFocusArea={(id) => id && setFocused(id)}
                robot={showRobot ? { decision: plan.decision } : undefined}
                maxRef={Object.fromEntries(baseline.areas.map((a) => [a.id, Math.max(40, ...a.readings) * 1.3]))}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 px-1.5 pt-2">
              <MapLegend sim showRobot={showRobot} />
              <span className="flex items-center gap-1 text-[10.5px] text-faint">
                <Info size={11} /> Illustrative schematic. Not a navigational or safety map.
              </span>
            </div>
          </section>
        </div>

        <section className="flex min-h-0 flex-col self-start rounded-xl border border-line bg-surface shadow-card lg:col-start-2 2xl:col-start-3 2xl:row-start-1 2xl:max-h-[calc(100vh-11rem)]">
          <div className="flex items-center gap-2 border-b border-line px-3.5 py-2.5">
            <h2 className="font-display text-[14px] font-semibold">Live system response</h2>
            <span className="ml-auto">
              <SourceTag source="simulated" />
            </span>
          </div>
          <div className="scroll-thin flex-1 space-y-3 overflow-y-auto p-3">
            <div className="space-y-2">
              <AnimatePresence initial={false} mode="popLayout">
                {alerts.map((a) => (
                  <AlertCard key={a.id} alert={a} isNew={!baseAlertKeys.has(alertKey(a))} focused={focused === a.areaId} onHover={(id) => id && setFocused(id)} />
                ))}
              </AnimatePresence>
              {alerts.length === 0 && (
                <div className="flex items-center gap-2.5 rounded-lg border border-dashed border-forest-200 bg-forest-50/60 px-3 py-2.5 text-[12px] text-ink-2">
                  <ShieldCheck size={17} className="shrink-0 text-forest-600" />
                  <span>
                    <span className="font-semibold text-forest-800">No alerts triggered.</span> Try raising a corridor slider.
                  </span>
                </div>
              )}
            </div>
            <div>
              <h3 className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-faint">Advisories & steward instructions</h3>
              <div className="space-y-1.5">
                {sim.advisories.map((a) => (
                  <AdvisoryItem key={a.id} a={a} isNew={!baseAdvKeys.has(`${a.category}|${a.areaId ?? ''}`)} />
                ))}
                {sim.advisories.length === 0 && <p className="text-[12px] text-muted">No weather or sensor advisories.</p>}
              </div>
            </div>
          </div>
        </section>
      </div>

      {(sim.accessibility || sim.transit || (sim.weatherStations?.length ?? 0) > 0) && (
        <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
          {sim.accessibility && <AccessibilityComfortCard summary={sim.accessibility} simulated />}
          {(sim.transit || (sim.weatherStations?.length ?? 0) > 0) && (
            <MicroClimatePanel transit={sim.transit} weatherStations={sim.weatherStations} simulated />
          )}
        </div>
      )}

      <div className={`grid grid-cols-1 gap-3 ${showRobot ? 'xl:grid-cols-[minmax(0,1fr)_420px]' : ''}`}>
        <ProjectionChart areas={sim.areas} timestamps={sim.timestamps} />
        {showRobot && <RobotPreview plan={plan} baseTimestamp={base} />}
      </div>
    </div>
  )
}
