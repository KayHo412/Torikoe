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

export const api = {
  timeline: () => call<TimelineResponse>('/timeline', () => mockApi.timeline()),
  series: () => call<SeriesResponse>('/series', () => mockApi.series()),
  dashboard: (index: number) => call<DashboardResponse>(`/dashboard?index=${index}`, () => mockApi.dashboard(index)),
  dashboardDefault: () => call<DashboardResponse>('/dashboard', () => mockApi.dashboardDefault()),
  dashboardAt: (at: string, opts?: { sandboxBaseline?: boolean }) =>
    call<DashboardResponse>(
      `/dashboard?at=${encodeURIComponent(at)}${opts?.sandboxBaseline ? '&sandboxBaseline=1' : ''}`,
      () => mockApi.dashboardAt(at),
    ),
  alertAction: (areaId: string, action: AlertAction, at: string) =>
    call<unknown>(
      `/alerts/${encodeURIComponent(areaId)}/${action}?at=${encodeURIComponent(at)}`,
      () => mockApi.alertAction(areaId, action, at),
      { method: 'POST' },
    ),
  presets: () => call<{ presets: SandboxPreset[] }>('/simulate/presets', () => mockApi.presets()),
  simulate: (req: SimulateRequest) => call<SimulateResponse>('/simulate', () => mockApi.simulate(req), json(req)),
  sensors: () => call<SensorsResponse>('/sensors', () => mockApi.sensors()),
  reloadSensors: () => call<unknown>('/sensors/reload', () => mockApi.reloadSensors(), { method: 'POST' }),
}
