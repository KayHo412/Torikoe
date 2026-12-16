import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../api/client'
import type { AlertAction, DashboardResponse, SeriesResponse, TimelineResponse } from '../api/types'

export default function useTodayData(reloadKey = 0) {
  const [selectedDate, setSelectedDate] = useState<string | undefined>(undefined)
  const [timeline, setTimeline] = useState<TimelineResponse | null>(null)
  const [series, setSeries] = useState<SeriesResponse | null>(null)
  const [index, setIndex] = useState<number | null>(null)
  const cache = useRef(new Map<number, DashboardResponse>())
  const [version, setVersion] = useState(0)
  const [current, setCurrent] = useState<DashboardResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const reqId = useRef(0)
  const tlReqId = useRef(0)
  const activeDateRef = useRef<string | undefined>(undefined)

  const loadTimeline = useCallback(async (dateOverride?: string, jumpToDefault = false) => {
    const id = ++tlReqId.current
    try {
      const targetDate = dateOverride ?? activeDateRef.current
      const [tl, sr] = await Promise.all([api.timeline(targetDate), api.series(targetDate).catch(() => null)])
      if (id !== tlReqId.current) return
      const resolvedDate = tl.selectedDate ?? targetDate
      activeDateRef.current = resolvedDate
      setSelectedDate(resolvedDate)
      setTimeline(tl)
      setSeries(sr)
      cache.current.clear()
      setVersion((v) => v + 1)
      setIndex((i) => {
        if (!jumpToDefault && i !== null && i < tl.slots.length) return i
        const d = tl.slots.findIndex((s) => s.timestamp === tl.defaultTimestamp)
        return d === -1 ? Math.max(0, tl.slots.length - 1) : d
      })
    } catch {
      if (id === tlReqId.current) setError('Could not load the replay timeline.')
    }
  }, [])

  useEffect(() => {
    loadTimeline()
  }, [loadTimeline, reloadKey])

  const selectDate = useCallback(
    (nextDate: string) => {
      if (nextDate === activeDateRef.current) return
      setLoading(true)
      loadTimeline(nextDate, true)
    },
    [loadTimeline],
  )

  // Always fetch fresh dashboard state so the persistent SQLite incident log stays synced across timestamps.
  useEffect(() => {
    if (index === null) return
    const id = ++reqId.current
    const hit = cache.current.get(index)
    if (hit) setCurrent(hit)
    else setLoading(true)
    api
      .dashboard(index, selectedDate)
      .then((d) => {
        cache.current.set(index, d)
        if (id === reqId.current) {
          setCurrent(d)
          setVersion((v) => v + 1)
        }
      })
      .catch(() => setError('Could not load dashboard data.'))
      .finally(() => id === reqId.current && setLoading(false))
  }, [index, timeline, selectedDate, reloadKey])

  const alertAction = useCallback(
    async (alertId: string, action: AlertAction, note?: string | null) => {
      if (!current || index === null) return
      const at = current.replay.currentTimestamp
      const optimistic: DashboardResponse = {
        ...current,
        alerts: current.alerts.map((a) =>
          a.id !== alertId && a.areaId !== alertId
            ? a
            : action === 'reset'
              ? { ...a, acknowledged: false, resolved: false, acknowledgedAt: null, resolvedAt: null, resolutionNote: null }
              : action === 'acknowledge'
                ? { ...a, acknowledged: true }
                : { ...a, acknowledged: true, resolved: true, resolutionNote: note ?? null },
        ),
      }
      setCurrent(optimistic)
      cache.current.clear()
      cache.current.set(index, optimistic)
      try {
        const res = (await api.alertAction(alertId, action, at, note, selectedDate)) as Partial<DashboardResponse> | null
        const next =
          res && Array.isArray(res.areas) && res.replay
            ? (res as DashboardResponse)
            : await api.dashboard(index, selectedDate)
        cache.current.clear()
        cache.current.set(index, next)
        setCurrent(next)
        setVersion((v) => v + 1)
      } catch {
        /* keep optimistic state */
      }
    },
    [current, index, selectedDate],
  )

  const clearIncidents = useCallback(async () => {
    if (!current || index === null) return
    const at = current.replay.currentTimestamp
    try {
      const next = await api.clearIncidents(at, selectedDate)
      cache.current.clear()
      cache.current.set(index, next)
      setCurrent(next)
      setVersion((v) => v + 1)
    } catch {
      /* ignore */
    }
  }, [current, index, selectedDate])

  return {
    selectedDate,
    selectDate,
    timeline,
    series,
    index,
    setIndex,
    current,
    loading,
    error,
    cache: cache.current,
    version,
    alertAction,
    clearIncidents,
    reload: loadTimeline,
  }
}
