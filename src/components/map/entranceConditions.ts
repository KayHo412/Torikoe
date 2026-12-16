import type { EvaluatedArea, OperationalAlert, WeatherSnapshot } from '../../api/types'

export type ConditionIconKey =
  | 'wheelchair'
  | 'slippery'
  | 'cold'
  | 'wind'
  | 'crowd'
  | 'calm'
  | 'offline'
  | 'signal'

export type ConditionTone = 'good' | 'warn' | 'danger' | 'cool'

export interface EntranceCondition {
  id: string
  label: string
  detail: string
  icon: ConditionIconKey
  tone: ConditionTone
}

/**
 * Derive situational condition badges for a single entrance from live or simulated
 * pedestrian + weather state, aligned with backend/rules.ts thresholds.
 */
export function deriveEntranceConditions(
  area: EvaluatedArea,
  weather: WeatherSnapshot | null | undefined,
  alert?: OperationalAlert,
): EntranceCondition[] {
  const out: EntranceCondition[] = []

  const hasWeather = Boolean(weather && weather.source !== 'unavailable')
  const temp = hasWeather ? (weather?.temperatureC ?? null) : null
  const wind = hasWeather ? (weather?.windSpeedMs ?? null) : null
  const chill = hasWeather ? (weather?.windChillC ?? temp) : null
  const freezeThaw = temp !== null && temp >= -3 && temp <= 2
  const heavyWind = wind !== null && wind >= 8

  // 1. Offline vs crowd status
  if (area.offline) {
    out.push({
      id: 'offline',
      label: 'Sensor offline',
      detail: 'No live pedestrian count reporting — staff should check this entrance visually.',
      icon: 'offline',
      tone: 'danger',
    })
  } else if (alert?.severity === 'high' || area.latestCount >= 180) {
    out.push({
      id: 'crowded',
      label: 'Crowded',
      detail: `Heavy foot traffic (${area.latestCount} / 15 min) — expect queue spillover near stalls.`,
      icon: 'crowd',
      tone: 'danger',
    })
  } else if (area.rising) {
    out.push({
      id: 'rising',
      label: 'Crowd rising',
      detail: `Pedestrian count jumped ${area.changePercent >= 0 ? '+' : ''}${area.changePercent}% to ${area.latestCount} / 15 min.`,
      icon: 'crowd',
      tone: 'warn',
    })
  } else {
    out.push({
      id: 'calm',
      label: 'Calm flow',
      detail: `Steady flow (${area.latestCount} / 15 min) with open walking space.`,
      icon: 'calm',
      tone: 'good',
    })
  }

  // 2. Wheelchair & stroller accessibility
  if (!area.offline) {
    const crowded = alert?.severity === 'high' || area.rising || area.latestCount >= 140
    if (!crowded && !freezeThaw && !heavyWind) {
      out.push({
        id: 'wheelchair-friendly',
        label: 'Wheelchair friendly',
        detail: `Clear, calm passage (${area.latestCount} / 15 min) suitable for wheelchairs and strollers.`,
        icon: 'wheelchair',
        tone: 'good',
      })
    } else {
      const reasons: string[] = []
      if (crowded) reasons.push('dense foot traffic')
      if (freezeThaw) reasons.push(`slushy freeze-thaw surface (${temp}°C)`)
      if (heavyWind) reasons.push(`strong wind (${wind} m/s)`)
      out.push({
        id: 'mobility-caution',
        label: 'Mobility caution',
        detail: `Strollers & wheelchairs may slow down due to ${reasons.join(' and ')}.`,
        icon: 'wheelchair',
        tone: freezeThaw && crowded ? 'danger' : 'warn',
      })
    }
  }

  // 3. Slippery / freeze-thaw surface risk
  if (freezeThaw) {
    const busy = !area.offline && (area.rising || area.latestCount >= 140)
    out.push({
      id: 'slippery',
      label: 'Slippery',
      detail: busy
        ? `${temp}°C freeze-thaw with heavy foot traffic compacts snow into slick ice or slush — check gritting.`
        : `${temp}°C near-freezing conditions can create slippery slush patches.`,
      icon: 'slippery',
      tone: busy ? 'danger' : 'warn',
    })
  }

  // 4. Cold stress
  if (chill !== null && chill <= -15) {
    out.push({
      id: 'severe-cold',
      label: 'Severe cold',
      detail: `Feels like ${chill}°C (${temp}°C, ${wind ?? 0} m/s wind) — shorten outdoor rotations and guide visitors to warm zones.`,
      icon: 'cold',
      tone: 'danger',
    })
  } else if (chill !== null && chill <= -10) {
    out.push({
      id: 'freezing',
      label: 'Freezing',
      detail: `Feels like ${chill}°C — expect visitors to cluster near sheltered glögi and food tents.`,
      icon: 'cold',
      tone: 'cool',
    })
  }

  // 5. Wind exposure
  if (wind !== null && wind >= 10) {
    out.push({
      id: 'strong-wind',
      label: 'Strong wind',
      detail: `Sustained ${wind} m/s wind — inspect signage/canopies and favor sheltered walkways.`,
      icon: 'wind',
      tone: 'danger',
    })
  } else if (wind !== null && wind >= 6) {
    out.push({
      id: 'windy',
      label: 'Windy',
      detail: `Brisk ${wind} m/s wind across open square approaches.`,
      icon: 'wind',
      tone: 'warn',
    })
  }

  // 6. Partial sensor signal
  if (!area.offline && area.sampleCount < 15) {
    out.push({
      id: 'partial-signal',
      label: `${area.sampleCount}/15 signal`,
      detail: `Only ${area.sampleCount} of 15 minute-buckets reported — treat count with caution.`,
      icon: 'signal',
      tone: 'warn',
    })
  }

  return out
}
