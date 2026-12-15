import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../api/client'
import type { AlertAction, DashboardResponse, TimelineResponse } from '../api/types'

export default function useTodayData() {
  const [timeline, setTimeline] = useState<TimelineResponse | null>(null)
  const [index, setIndex] = useState<number | null>(null)
  const cache = useRef(new Map<number, DashboardResponse>())
  const [version, setVersion] = useState(0)
  const [current, setCurrent] = useState<DashboardResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const reqId = useRef(0)

  const loadTimeline = useCallback(async () => {
    try {
      const tl = await api.timeline()
      setTimeline(tl)
      cache.current.clear()
      setVersion((v) => v + 1)
      setIndex((i) => {
        if (i !== null && i < tl.slots.length) return i
        const d = tl.slots.findIndex((s) => s.timestamp === tl.defaultTimestamp)
        return d === -1 ? Math.max(0, tl.slots.length - 1) : d
      })
    } catch {
      setError('Could not load the replay timeline.')
    }
  }, [])

  useEffect(() => {
    loadTimeline()
  }, [loadTimeline])

  const fetchSlot = useCallback(async (i: number) => {
    const hit = cache.current.get(i)
    if (hit) return hit
    const d = await api.dashboard(i)
    cache.current.set(i, d)
    setVersion((v) => v + 1)
    return d
  }, [])

  // Current slot + prefetch the next one for smooth playback.
  useEffect(() => {
    if (index === null) return
    const id = ++reqId.current
    const hit = cache.current.get(index)
    if (hit) setCurrent(hit)
    else setLoading(true)
    fetchSlot(index)
      .then((d) => {
        if (id === reqId.current) setCurrent(d)
      })
      .catch(() => setError('Could not load dashboard data.'))
      .finally(() => id === reqId.current && setLoading(false))
    if (timeline && index + 1 < timeline.slots.length) fetchSlot(index + 1).catch(() => {})
  }, [index, fetchSlot, timeline])

  // Background prefetch of the whole day for the activity chart.
  useEffect(() => {
    if (!timeline) return
    let cancelled = false
    ;(async () => {
      const all = timeline.slots.map((s) => s.index)
      for (let k = 0; k < all.length && !cancelled; k += 4) {
        await Promise.all(all.slice(k, k + 4).map((i) => fetchSlot(i).catch(() => null)))
      }
    })()
    return () => {
      cancelled = true
    }
  }, [timeline, fetchSlot])

  const alertAction = useCallback(
    async (areaId: string, action: AlertAction) => {
      if (!current || index === null) return
      const at = current.replay.currentTimestamp
      const optimistic: DashboardResponse = {
        ...current,
        alerts: current.alerts.map((a) =>
          a.areaId !== areaId
            ? a
            : action === 'reset'
              ? { ...a, acknowledged: false, resolved: false }
              : action === 'acknowledge'
                ? { ...a, acknowledged: true }
                : { ...a, acknowledged: true, resolved: true },
        ),
      }
      setCurrent(optimistic)
      cache.current.set(index, optimistic)
      try {
        const res = (await api.alertAction(areaId, action, at)) as Partial<DashboardResponse> | null
        let next: DashboardResponse
        if (res && Array.isArray(res.areas) && res.replay) next = res as DashboardResponse
        else next = await api.dashboard(index)
        cache.current.set(index, next)
        setCurrent(next)
        setVersion((v) => v + 1)
      } catch {
        /* keep optimistic state */
      }
    },
    [current, index],
  )

  return { timeline, index, setIndex, current, loading, error, cache: cache.current, version, alertAction, reload: loadTimeline }
}
