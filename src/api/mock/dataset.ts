// Deterministic demo dataset standing in for the Reality Twin CSV export when
// the backend is unreachable. One market day, 11:00–20:00, 15-minute buckets.
import type { MapSlot } from '../types'

export const DEMO_DATE = '2026-12-13'

export interface DemoArea {
  id: string
  name: string
  sensorId: string
  direction: string
  mapSlot: MapSlot
  /** counts per slot; null = sensor not reporting */
  counts: (number | null)[]
  samples: number[]
}

export interface DemoWeather {
  temperatureC: number | null
  windSpeedMs: number | null
}

function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const TIMESTAMPS: string[] = Array.from({ length: 37 }, (_, i) => {
  const mins = 11 * 60 + i * 15
  return `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`
})

export const toMinutes = (ts: string) => {
  const [h, m] = ts.split(':').map(Number)
  return h * 60 + m
}

const gauss = (x: number, mu: number, sigma: number) => Math.exp(-((x - mu) ** 2) / (2 * sigma ** 2))

interface Profile {
  base: number
  lunch: number
  peak: number
  evening: number
  peakAt?: number
}

function series(profile: Profile, seed: number): number[] {
  const rnd = mulberry32(seed)
  return TIMESTAMPS.map((ts) => {
    const h = toMinutes(ts) / 60
    // gentle ramp up after opening and down after 19:00
    const open = (0.62 + 0.38 * Math.min(1, Math.max(0, h - 11) / 1.25)) * (h > 19.2 ? Math.max(0.35, 1 - (h - 19.2) * 0.8) : 1)
    const v =
      profile.base * open +
      profile.lunch * gauss(h, 12.1, 0.35) +
      profile.peak * gauss(h, profile.peakAt ?? 16.3, 0.32) +
      profile.evening * gauss(h, 18.5, 0.3)
    return Math.max(0, Math.round(v * (0.92 + rnd() * 0.16)))
  })
}

function samplesFor(counts: (number | null)[], seed: number) {
  const rnd = mulberry32(seed)
  return counts.map((c) => (c === null ? 0 : rnd() < 0.12 ? 11 + Math.floor(rnd() * 4) : 15))
}

function build(): DemoArea[] {
  const defs: Array<Omit<DemoArea, 'counts' | 'samples'> & { profile: Profile; seed: number }> = [
    {
      id: 'keskustori-a-west-eastbound',
      name: 'Kauppakatu entrance',
      sensorId: 'RT-KT-01',
      direction: 'eastbound',
      mapSlot: 'west-corridor',
      profile: { base: 58, lunch: 30, peak: 55, evening: 22 },
      seed: 11,
    },
    {
      id: 'keskustori-b-north-southbound',
      name: 'North walkway',
      sensorId: 'RT-KT-02',
      direction: 'southbound',
      mapSlot: 'north-walkway',
      profile: { base: 46, lunch: 22, peak: 64, evening: 30, peakAt: 16.2 },
      seed: 22,
    },
    {
      id: 'keskustori-c-north-bike-westbound',
      name: 'North cycle lane',
      sensorId: 'RT-KT-03',
      direction: 'westbound',
      mapSlot: 'north-bike',
      profile: { base: 14, lunch: 6, peak: 12, evening: 5 },
      seed: 33,
    },
    {
      id: 'keskustori-d-south-eastbound',
      name: 'Hämeenkatu walkway',
      sensorId: 'RT-KT-04',
      direction: 'eastbound',
      mapSlot: 'south-walkway',
      profile: { base: 72, lunch: 34, peak: 48, evening: 40 },
      seed: 44,
    },
    {
      id: 'keskustori-e-east-northbound',
      name: 'Teatteri street edge',
      sensorId: 'RT-KT-05',
      direction: 'northbound',
      mapSlot: 'east-street',
      profile: { base: 34, lunch: 10, peak: 30, evening: 38 },
      seed: 55,
    },
  ]
  return defs.map(({ profile, seed, ...rest }) => {
    const counts: (number | null)[] = series(profile, seed)
    if (rest.mapSlot === 'north-bike') {
      // Sensor gap 14:00–15:00 — distinguishes missing data from zero.
      for (let i = 12; i <= 16; i++) counts[i] = null
    }
    if (rest.mapSlot === 'east-street') {
      // Genuine zero readings during a short street closure.
      counts[8] = 0
      counts[9] = 0
    }
    return { ...rest, counts, samples: samplesFor(counts, seed + 1) }
  })
}

export const DEMO_AREAS: DemoArea[] = build()

export const DEMO_WEATHER: DemoWeather[] = (() => {
  const rnd = mulberry32(99)
  return TIMESTAMPS.map((ts, i) => {
    if (i === 10) return { temperatureC: null, windSpeedMs: null } // station gap 13:30
    const h = toMinutes(ts) / 60
    const temp = -6.4 - (h - 11) * 0.48 + (rnd() - 0.5) * 0.4
    const wind = 3.6 + 4.6 * gauss(h, 16, 1.1) + (rnd() - 0.5) * 0.8
    return { temperatureC: Math.round(temp * 10) / 10, windSpeedMs: Math.round(wind * 10) / 10 }
  })
})()

export const STATION = {
  stationName: 'Keskustori RT weather mast',
  tempSensorId: 'RT-WX-T01',
  windSensorId: 'RT-WX-W01',
}
