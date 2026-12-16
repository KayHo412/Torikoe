// Backend API contract (served under /api, proxied to 127.0.0.1:3001).

export type MapSlot =
  | 'northwest-entrance'
  | 'northeast-entrance'
  | 'southeast-entrance'
  | 'southwest-entrance'
  | 'south-bike'
  | 'north-bike'
  | 'center-plaza'
  | 'ambient'

export type Severity = 'info' | 'medium' | 'high'

export interface EvaluatedArea {
  id: string
  name: string
  sensorId?: string
  direction?: string
  mapSlot: MapSlot
  readings: number[]
  latestCount: number
  previousCount: number
  changePercent: number
  rising: boolean
  offline: boolean
  sampleCount: number
  simulatedBaseline?: boolean
  projection: {
    in15Min: number
    in30Min: number
    projectedChangePercent: number
    willTriggerNextInterval: boolean
    method: 'damped-linear-heuristic'
  }
}

export interface OperationalAlert {
  id: string
  areaId: string
  areaName: string
  severity: Severity
  title: string
  recommendation: string
  latestCount: number
  previousCount: number
  changePercent: number
  timestamp: string
  acknowledged: boolean
  resolved: boolean
  acknowledgedAt?: string | null
  resolvedAt?: string | null
  resolutionNote?: string | null
}

export interface OperationalAdvisory {
  id: string
  category:
    | 'weather-cold'
    | 'weather-wind'
    | 'weather-freeze-thaw'
    | 'combined-weather-surge'
    | 'sensor-health'
  severity: Severity
  title: string
  reason: string
  recommendation: string
  areaId?: string
}

export interface AccessibilityComfortSummary {
  strollerPassability: 'smooth' | 'caution' | 'difficult'
  queueComfort: 'comfortable' | 'chilly' | 'harsh'
  recommendedEntrance: {
    areaId: string
    areaName: string
    reason: string
  } | null
  factors: string[]
  staffNoticeDraft: string
  staffNoticeDraftFi?: string
}

export interface WeatherSnapshot {
  timestamp: string
  stationName: string
  temperatureC: number | null
  windSpeedMs: number | null
  windChillC: number | null
  tempSensorId?: string
  windSensorId?: string
  source: 'reality-twin-csv' | 'sandbox-override' | 'unavailable'
}

export interface AvailableDateOption {
  date: string
  label: string
  slotCount: number
}

export interface ReplayInfo {
  selectedDate?: string
  availableDates?: AvailableDateOption[]
  currentTimestamp: string
  currentIndex: number
  totalSlots: number
  hasPrevious: boolean
  hasNext: boolean
  availableTimestamps: string[]
}

export interface DashboardResponse {
  sourceLabel: string
  isSimulated: boolean
  rule: string
  rulePercent: number
  timestamps: string[]
  areas: EvaluatedArea[]
  latestTotal: number
  alerts: OperationalAlert[]
  advisories: OperationalAdvisory[]
  weather: WeatherSnapshot | null
  accessibility?: AccessibilityComfortSummary | null
  replay: ReplayInfo
  generatedAt: string
}

export interface TimelineSlot {
  index: number
  timestamp: string
  bucketIso: string
  totalPeoplePer15Min: number
  risingAreaIds: string[]
  alertCount: number
  temperatureC: number | null
  windSpeedMs: number | null
}

export interface TimelineResponse {
  sourceLabel: string
  selectedDate?: string
  availableDates?: AvailableDateOption[]
  defaultTimestamp: string
  surgeTimestamps: string[]
  slots: TimelineSlot[]
}

export type AlertAction = 'acknowledge' | 'resolve' | 'reset'

export interface AreaOverride {
  targetCount?: number
  deltaPeople?: number
  multiplier?: number
  forceOffline?: boolean
}

export interface WeatherOverride {
  temperatureC?: number
  windSpeedMs?: number
}

export interface SandboxPreset {
  id: string
  name: string
  description: string
  areaOverrides?: Record<string, AreaOverride>
  weatherOverrides?: WeatherOverride
  icon?: string
}

export interface SimulateRequest {
  presetId?: string
  areaOverrides?: Record<string, AreaOverride>
  weatherOverrides?: WeatherOverride
}

export interface BaselineComparison {
  baselineTotal: number
  simulatedTotal: number
  deltaTotal: number
  baselineAlertCount: number
  simulatedAlertCount: number
  baselineWindChillC: number | null
  simulatedWindChillC: number | null
}

export interface SimulateResponse extends Omit<DashboardResponse, 'replay'> {
  presetApplied?: string | null
  baselineComparison: BaselineComparison
}

// Assumed shape — rendered defensively.
export interface SensorFile {
  fileName: string
  sensorIds: string[]
  rowCount: number
  firstTimestamp?: string
  lastTimestamp?: string
  gaps?: Array<{ sensorId?: string; from: string; to: string }>
}

export interface SensorsResponse {
  files: SensorFile[]
}

export interface SeriesResponse {
  sourceLabel: string
  selectedDate?: string
  availableDates?: AvailableDateOption[]
  slots: Array<{
    index: number
    timestamp: string
    bucketIso: string
  }>
  areas: Array<{
    id: string
    name: string
    mapSlot: MapSlot
    counts: Array<number | null>
  }>
}
