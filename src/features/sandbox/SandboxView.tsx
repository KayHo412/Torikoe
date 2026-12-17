import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence } from 'motion/react'
import { Bell, Bot, ChevronDown, Crosshair, Eye, EyeOff, Layers, ShieldCheck, SlidersHorizontal, X } from 'lucide-react'
import { api } from '../../api/client'
import type { AreaOverride, SandboxPreset, SimulateResponse, WeatherOverride } from '../../api/types'
import { SEVERITY_RANK, isCorridor } from '../../lib/format'
import AccessibilityComfortCard from '../../components/ui/AccessibilityComfortCard'
import KeskustoriMap, { MapLegend } from '../../components/map/KeskustoriMap'
import { AdvisoryItem, AlertCard } from '../today/AlertsPanel'
import ScenarioPicker from './ScenarioPicker'
import ScenarioControls from './ScenarioControls'
import ComparisonStrip from './ComparisonStrip'
import ProjectionChart from './ProjectionChart'
import RobotPreview from './RobotPreview'
import { DEFAULT_ROBOT_TARGET, snapToWalkableTarget, type RobotTarget } from './robotGraph'
import { planRobot } from './robotLogic'

const CALM_OVERRIDES: Record<string, AreaOverride> = {
  'northwest-entrance': { targetCount: 80 },
  'northeast-entrance': { targetCount: 80 },
  'southeast-entrance': { targetCount: 80 },
  'southwest-entrance': { targetCount: 80 },
}

const CALM_WEATHER: WeatherOverride = { temperatureC: -4, windSpeedMs: 2 }

export default function SandboxView({ reloadKey = 0 }: { reloadKey?: number }) {
  const [presets, setPresets] = useState<SandboxPreset[]>([])
  const [presetId, setPresetId] = useState<string | null>(null)
  const [modified, setModified] = useState(false)
  const [areaOverrides, setAreaOverrides] = useState<Record<string, AreaOverride>>(CALM_OVERRIDES)
  const [weatherOverrides, setWeatherOverrides] = useState<WeatherOverride>(CALM_WEATHER)
  const [focused, setFocused] = useState<string | null>(null)
  const [openBoxes, setOpenBoxes] = useState<string[]>([])
  const [showRobot, setShowRobot] = useState(true)
  const [pinMode, setPinMode] = useState(false)
  const [robotTarget, setRobotTarget] = useState<RobotTarget>(DEFAULT_ROBOT_TARGET)
  const [controlsOpenMobile, setControlsOpenMobile] = useState(false)
  const [sim, setSim] = useState<SimulateResponse | null>(null)
  const [pending, setPending] = useState(false)
  const req = useRef(0)

  const applyPreset = useCallback((p: SandboxPreset) => {
    setPresetId(p.id)
    setModified(false)
    setAreaOverrides({ ...CALM_OVERRIDES, ...(p.areaOverrides ?? {}) })
    setWeatherOverrides({ ...CALM_WEATHER, ...(p.weatherOverrides ?? {}) })
  }, [])

  useEffect(() => {
    api.presets().then((pr) => {
      setPresets(pr.presets)
      if (pr.presets[0]) applyPreset(pr.presets[0])
    })
  }, [applyPreset, reloadKey])

  // Pure simulation: every slider/preset change → POST /api/simulate (debounced 120 ms)
  useEffect(() => {
    setPending(true)
    const id = ++req.current
    const t = setTimeout(() => {
      api
        .simulate({
          presetId: modified ? undefined : (presetId ?? undefined),
          areaOverrides,
          weatherOverrides,
        })
        .then((r) => id === req.current && setSim(r))
        .finally(() => id === req.current && setPending(false))
    }, 120)
    return () => clearTimeout(t)
  }, [presetId, modified, areaOverrides, weatherOverrides])

  const corridors = useMemo(() => (sim?.areas ?? []).filter(isCorridor), [sim])
  const plan = useMemo(
    () => (sim ? planRobot(sim.areas, sim.alerts, sim.weather, robotTarget) : null),
    [sim, robotTarget],
  )

  if (!sim || !plan) {
    return (
      <div className="space-y-3.5">
        {[56, 520].map((h, i) => (
          <div key={i} className="animate-shimmer rounded-[10px] border border-line bg-surface" style={{ height: h }} />
        ))}
      </div>
    )
  }

  const mark = () => setModified(true)
  const alerts = sim.alerts.filter((a) => !a.resolved).sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity])
  const corridorIds = corridors.map((c) => c.id)
  const visibleBoxes = openBoxes.filter((id) => corridorIds.includes(id))
  const allBoxesOpen = corridorIds.length > 0 && visibleBoxes.length === corridorIds.length
  const toggleBox = (id: string) =>
    setOpenBoxes((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]))

  return (
    <div className="space-y-3.5">
      <ScenarioPicker presets={presets} selected={presetId} modified={modified} onSelect={(p) => applyPreset(p)} />

      {/* 3-column operational console starting at xl (1280px): Controls | Map | Alerts & solutions */}
      <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-[256px_minmax(0,1fr)_328px]">
        {/* Column 1: Scenario Controls */}
        <section className="overflow-hidden rounded-[10px] border border-line bg-surface">
          <button
            type="button"
            onClick={() => setControlsOpenMobile((v) => !v)}
            className="flex w-full items-center justify-between border-b border-line px-4 py-2.5 text-left xl:pointer-events-none"
            aria-expanded={controlsOpenMobile}
          >
            <span className="flex items-center gap-2">
              <SlidersHorizontal size={14} strokeWidth={1.8} className="text-sim" />
              <span className="font-display text-[15px] font-semibold tracking-[-0.01em] text-ink">Scenario controls</span>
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
              onReset={() => {
                setAreaOverrides(CALM_OVERRIDES)
                setWeatherOverrides(CALM_WEATHER)
                setPresetId('calm-market')
                setModified(false)
              }}
              focused={focused}
              onFocus={setFocused}
            />
          </div>
        </section>

        {/* Column 2: Simulation Summary + Interactive Click-to-Pin Map */}
        <div className="min-w-0 overflow-hidden rounded-[10px] border border-line bg-surface">
          <div className={`transition-opacity ${pending ? 'opacity-75' : ''}`}>
            <ComparisonStrip
              total={sim.latestTotal}
              alertCount={alerts.length}
              advisoryCount={sim.advisories.length}
              windChillC={sim.weather?.windChillC ?? null}
              temperatureC={sim.weather?.temperatureC ?? null}
              windSpeedMs={sim.weather?.windSpeedMs ?? null}
            />
          </div>
          <section className="flex flex-col">
            <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-2.5">
              <h1 className="mr-1 font-display text-[16px] font-semibold leading-none tracking-[-0.01em] text-ink">Keskustori</h1>
              <button
                type="button"
                onClick={() => {
                  setShowRobot(true)
                  setPinMode((v) => !v)
                }}
                aria-pressed={pinMode}
                aria-label="Set robot destination"
                title="Set robot destination"
                className={`inline-flex h-7 w-7 items-center justify-center gap-1.5 rounded-[6px] border text-[12px] font-semibold leading-none transition-colors sm:w-auto sm:px-2.5 ${
                  pinMode
                    ? 'border-sim bg-sim text-white'
                    : 'border-line-strong bg-surface text-ink-2 hover:border-sim hover:text-sim-ink'
                }`}
              >
                <Crosshair size={13} />
                <span className="hidden sm:inline">
                  {pinMode ? 'Click map to set destination…' : 'Set robot destination'}
                </span>
              </button>
              {robotTarget.isCustom && (
                <button
                  type="button"
                  onClick={() => {
                    setRobotTarget(DEFAULT_ROBOT_TARGET)
                    setPinMode(false)
                  }}
                  title="Reset destination to default"
                  className="inline-flex h-7 max-w-[140px] items-center gap-1 rounded-[6px] border border-line bg-canvas px-2 text-[11.5px] font-medium leading-none text-muted hover:border-line-strong hover:text-ink sm:max-w-none"
                >
                  <X size={11} className="shrink-0" />
                  <span className="truncate">{robotTarget.label}</span>
                </button>
              )}
              <div className="ml-auto flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setOpenBoxes(allBoxesOpen ? [] : corridorIds)}
                  aria-pressed={allBoxesOpen}
                  className={`hidden h-7 items-center gap-1.5 rounded-[6px] border px-2.5 text-[12px] font-medium leading-none transition-colors sm:inline-flex ${
                    visibleBoxes.length > 0
                      ? 'border-sim/40 bg-sim-soft text-sim-ink'
                      : 'border-line bg-surface text-muted hover:border-line-strong hover:text-ink'
                  }`}
                >
                  <Layers size={12} />
                  {allBoxesOpen ? 'Hide labels' : `Show labels (${visibleBoxes.length}/${corridorIds.length})`}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowRobot((v) => {
                      if (v) setPinMode(false)
                      return !v
                    })
                  }}
                  aria-pressed={showRobot}
                  aria-label="Toggle robot route"
                  title="Robot"
                  className={`inline-flex h-7 w-7 items-center justify-center gap-1.5 rounded-[6px] border text-[12px] font-medium leading-none transition-colors sm:w-auto sm:px-2.5 ${
                    showRobot ? 'border-sim/40 bg-sim-soft text-sim-ink' : 'border-line bg-surface text-muted hover:border-line-strong hover:text-ink'
                  }`}
                >
                  <Bot size={13} />
                  <span className="hidden items-center gap-1 sm:inline-flex">
                    {showRobot ? <Eye size={11} /> : <EyeOff size={11} />}
                    Robot
                  </span>
                </button>
              </div>
            </div>
            <div className="bg-[#f6f8fb]">
              <KeskustoriMap
                areas={sim.areas}
                alerts={sim.alerts}
                weather={sim.weather}
                mode="simulated"
                focusedAreaId={focused}
                onFocusArea={(id) => id && setFocused(id)}
                openAreaIds={visibleBoxes}
                onToggleArea={toggleBox}
                pinMode={pinMode}
                onMapClick={(svgX, svgY) => {
                  setRobotTarget(snapToWalkableTarget(svgX, svgY))
                  setPinMode(false)
                }}
                robot={
                  showRobot
                    ? {
                        decision: plan.decision,
                        idealPathD: plan.path.idealPathD,
                        activePathD: plan.path.activePathD,
                        rerouted: plan.path.rerouted,
                        target: plan.target,
                      }
                    : undefined
                }
                maxRef={Object.fromEntries(sim.areas.map((a) => [a.id, 220]))}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-surface px-4 py-2.5">
              <MapLegend sim showRobot={showRobot} />
            </div>
          </section>
        </div>

        {/* Column 3: Live Alerts & Steward Solutions */}
        <section className="flex min-h-0 flex-col overflow-hidden rounded-[10px] border border-line bg-surface xl:max-h-[680px]">
          <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
            <div className="flex items-center gap-2">
              <Bell size={14} strokeWidth={1.8} className="text-sim" />
              <h2 className="font-display text-[15px] font-semibold tracking-[-0.01em] text-ink">Alerts and solutions</h2>
            </div>
            <span className="rounded-full bg-canvas px-2 py-0.5 text-[11.5px] font-semibold tnum text-ink-2">
              {alerts.length} alert{alerts.length === 1 ? '' : 's'}
            </span>
          </div>
          <div className="scroll-thin flex-1 overflow-y-auto">
            <div>
              <AnimatePresence initial={false} mode="popLayout">
                {alerts.map((a) => (
                  <AlertCard key={a.id} alert={a} focused={focused === a.areaId} onHover={(id) => id && setFocused(id)} />
                ))}
              </AnimatePresence>
              {alerts.length === 0 && (
                <div className="flex items-center gap-2.5 border-b border-line bg-forest-50/50 px-4 py-3.5 text-[12.5px] text-ink-2">
                  <ShieldCheck size={16} className="shrink-0 text-forest-600" />
                  <span>All entrances are calm. Move any entrance slider to 100 or higher to trigger an alert.</span>
                </div>
              )}
            </div>
            <div>
              <div className="border-b border-line bg-canvas/70 px-4 py-2 text-[12px] font-semibold text-ink-2">
                Weather and sensor notes ({sim.advisories.length})
              </div>
              <div>
                {sim.advisories.map((a) => (
                  <AdvisoryItem key={a.id} a={a} />
                ))}
                {sim.advisories.length === 0 && (
                  <p className="px-4 py-3 text-[12.5px] text-muted">No weather or sensor warnings in this scenario.</p>
                )}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Entry Guidance + Service Robot side-by-side */}
      <div className={`grid grid-cols-1 gap-3.5 ${showRobot ? 'lg:grid-cols-2' : ''}`}>
        {sim.accessibility && (
          <div className="overflow-hidden rounded-[10px] border border-line bg-surface">
            <AccessibilityComfortCard summary={sim.accessibility} weather={sim.weather} simulated />
          </div>
        )}
        {showRobot && <RobotPreview plan={plan} />}
      </div>

      {/* Short-term trend projection (always visible in What-If Sandbox) */}
      <ProjectionChart areas={sim.areas} timestamps={sim.timestamps} />
    </div>
  )
}
