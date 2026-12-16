import type {
  AlertAction,
  DashboardResponse,
  SandboxPreset,
  SensorsResponse,
  SeriesResponse,
  SimulateRequest,
  SimulateResponse,
  TimelineResponse,
} from './types'
import { mockApi } from './mock/mockApi'

export type ApiMode = 'probing' | 'live' | 'mock'

// Minimal external store for the API mode so components can subscribe.
let mode: ApiMode = 'probing'
let lastLiveAt: string | null = null
const listeners = new Set<() => void>()
let retryTimer: ReturnType<typeof setInterval> | null = null

function setMode(next: ApiMode) {
  if (mode === next) return
  mode = next
  listeners.forEach((l) => l())
}

export const apiModeStore = {
  subscribe(l: () => void) {
    listeners.add(l)
    return () => listeners.delete(l)
  },
  getSnapshot: () => mode,
  getLastLiveAt: () => lastLiveAt,
}

const TIMEOUT_MS = 2500

async function liveFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS)
  try {
    const res = await fetch(`/api${path}`, { ...init, signal: ctrl.signal })
    const type = res.headers.get('content-type') ?? ''
    if (!res.ok || !type.includes('application/json')) throw new Error(`API ${res.status}`)
    return (await res.json()) as T
  } finally {
    clearTimeout(t)
  }
}

function startRetry() {
  if (retryTimer) return
  retryTimer = setInterval(async () => {
    try {
      await liveFetch('/health')
      setMode('live')
      lastLiveAt = new Date().toISOString()
      if (retryTimer) clearInterval(retryTimer)
      retryTimer = null
    } catch {
      /* still offline */
    }
  }, 30000)
}

async function call<T>(path: string, mock: () => Promise<T>, init?: RequestInit): Promise<T> {
  if (mode !== 'mock') {
    try {
      const data = await liveFetch<T>(path, init)
      lastLiveAt = new Date().toISOString()
      setMode('live')
      return data
    } catch {
      setMode('mock')
      startRetry()
    }
  }
  return mock()
}

const json = (body: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

const dateParam = (date?: string, prefix = '?') => (date ? `${prefix}date=${encodeURIComponent(date)}` : '')

export const api = {
  timeline: (date?: string) => call<TimelineResponse>(`/timeline${dateParam(date)}`, () => mockApi.timeline()),
  series: (date?: string) => call<SeriesResponse>(`/series${dateParam(date)}`, () => mockApi.series()),
  dashboard: (index: number, date?: string) =>
    call<DashboardResponse>(`/dashboard?index=${index}${dateParam(date, '&')}`, () => mockApi.dashboard(index)),
  dashboardDefault: (date?: string) =>
    call<DashboardResponse>(`/dashboard${dateParam(date)}`, () => mockApi.dashboardDefault()),
  dashboardAt: (at: string, date?: string) =>
    call<DashboardResponse>(`/dashboard?at=${encodeURIComponent(at)}${dateParam(date, '&')}`, () => mockApi.dashboardAt(at)),
  alertAction: (alertId: string, action: AlertAction, at: string, note?: string | null, date?: string) =>
    call<unknown>(
      `/alerts/${encodeURIComponent(alertId)}/${action}?at=${encodeURIComponent(at)}${dateParam(date, '&')}`,
      () => mockApi.alertAction(alertId.split('@')[0], action, at),
      note ? json({ note }) : { method: 'POST' },
    ),
  exportIncidentsCsv: async (fallbackAlerts?: import('./types').OperationalAlert[]): Promise<string> => {
    if (mode !== 'mock') {
      try {
        const res = await fetch('/api/incidents/export.csv')
        if (res.ok && (res.headers.get('content-type') ?? '').includes('text/csv')) {
          return await res.text()
        }
      } catch {
        /* fall back to client-side CSV generation */
      }
    }
    const esc = (v: unknown) => {
      const s = v === null || v === undefined ? '' : String(v)
      return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
    }
    const header = [
      'id',
      'detected_at_eet',
      'entrance',
      'severity',
      'previous_count',
      'latest_count',
      'change_percent',
      'status',
      'acknowledged_at',
      'resolved_at',
      'action_taken',
    ]
    const rows = (fallbackAlerts ?? []).map((a) => [
      a.id,
      a.timestamp,
      a.areaName,
      a.severity,
      a.previousCount,
      a.latestCount,
      a.changePercent,
      a.resolved ? 'resolved' : a.acknowledged ? 'acknowledged' : 'open',
      a.acknowledgedAt ?? '',
      a.resolvedAt ?? '',
      a.resolutionNote ?? '',
    ])
    return [header, ...rows].map((r) => r.map(esc).join(',')).join('\r\n') + '\r\n'
  },
  clearIncidents: (at: string, date?: string) =>
    call<DashboardResponse>(
      `/incidents?at=${encodeURIComponent(at)}${dateParam(date, '&')}`,
      () => mockApi.dashboardAt(at),
      { method: 'DELETE' },
    ),
  presets: () => call<{ presets: SandboxPreset[] }>('/simulate/presets', () => mockApi.presets()),
  simulate: (req: SimulateRequest) => call<SimulateResponse>('/simulate', () => mockApi.simulate(req), json(req)),
  sensors: () => call<SensorsResponse>('/sensors', () => mockApi.sensors()),
  reloadSensors: () => call<unknown>('/sensors/reload', () => mockApi.reloadSensors(), { method: 'POST' }),
}
