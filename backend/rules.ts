import { lookupByAreaId } from './data-sources/sensor-registry.js';
import type { MapSlot, PedestrianReading, WeatherSnapshot } from './data-sources/types.js';
import { isRising, MIN_BASELINE_FOR_RISE, RISING_THRESHOLD_PERCENT } from './rising-rule.js';

export type AlertSeverity = 'info' | 'medium' | 'high';
export type AdvisoryCategory =
  | 'weather-cold'
  | 'weather-wind'
  | 'weather-freeze-thaw'
  | 'combined-weather-surge'
  | 'sensor-health';

export interface AreaProjection {
  in15Min: number;
  in30Min: number;
  projectedChangePercent: number;
  willTriggerNextInterval: boolean;
  method: 'damped-linear-heuristic';
}

export interface EvaluatedArea {
  id: string;
  name: string;
  sensorId?: string;
  direction?: string;
  mapSlot: MapSlot;
  readings: number[];
  latestCount: number;
  previousCount: number;
  changePercent: number;
  rising: boolean;
  offline: boolean;
  sampleCount: number;
  projection: AreaProjection;
}

export interface OperationalAlert {
  id: string;
  areaId: string;
  areaName: string;
  severity: AlertSeverity;
  title: string;
  recommendation: string;
  latestCount: number;
  previousCount: number;
  changePercent: number;
  timestamp: string;
  acknowledged: boolean;
  resolved: boolean;
}

export interface OperationalAdvisory {
  id: string;
  category: AdvisoryCategory;
  severity: AlertSeverity;
  title: string;
  reason: string;
  recommendation: string;
  areaId?: string;
}

export interface AlertActionState {
  acknowledged: boolean;
  resolved: boolean;
}

export interface EvaluationResult {
  timestamps: string[];
  areas: EvaluatedArea[];
  latestTotal: number;
  alerts: OperationalAlert[];
  advisories: OperationalAdvisory[];
  weather: WeatherSnapshot | null;
  rule: string;
  rulePercent: number;
}

/**
 * Transparent damped linear projection over the last 3 intervals (+15 min, +30 min).
 * Not machine learning — purely a visible trend heuristic for staff planning.
 */
export function projectNextIntervals(readings: number[], offline = false): AreaProjection {
  const latest = readings.at(-1) ?? 0;
  if (offline || readings.length < 2) {
    return {
      in15Min: latest,
      in30Min: latest,
      projectedChangePercent: 0,
      willTriggerNextInterval: false,
      method: 'damped-linear-heuristic',
    };
  }

  const prev = readings.at(-2) ?? latest;
  const recentDelta = latest - prev;
  const prevDelta = readings.length >= 3 ? prev - (readings.at(-3) ?? prev) : recentDelta;
  // Weighted velocity: 70% most recent step, 30% preceding step, damped by 0.65 to avoid runaway extrapolation
  const dampedStep = (0.7 * recentDelta + 0.3 * prevDelta) * 0.65;

  const in15Min = Math.max(0, Math.round(latest + dampedStep));
  const in30Min = Math.max(0, Math.round(in15Min + dampedStep * 0.5));
  const projectedChangePercent = latest > 0 ? Math.round(((in15Min - latest) / latest) * 100) : 0;

  return {
    in15Min,
    in30Min,
    projectedChangePercent,
    willTriggerNextInterval: isRising(latest, in15Min),
    method: 'damped-linear-heuristic',
  };
}

function buildStewardRecommendation(area: EvaluatedArea, weather: WeatherSnapshot | null): string {
  const def = lookupByAreaId(area.id);
  const temp = weather?.temperatureC ?? null;
  const harshCold = (weather?.windChillC ?? 0) <= -10;
  const strongWind = (weather?.windSpeedMs ?? 0) >= 6;
  const freezeThaw = temp !== null && temp >= -3 && temp <= 2;

  let base = `Ask a steward to check ${area.name}, verify stall queues are not narrowing passage for strollers/wheelchairs, and help keep pedestrian flow comfortable.`;
  if (def?.oppositeAreaId) {
    const opposite = lookupByAreaId(def.oppositeAreaId);
    if (opposite) {
      base = `Ask a steward to check ${area.name} for stall-queue spillover (keep stroller/wheelchair passage clear) and guide through-commuters toward ${opposite.areaName}.`;
    }
  }

  if (freezeThaw) {
    return `${base} Near-freezing temperatures (${temp}°C) may pack snow into slippery ice/slush — check whether gritting is needed.`;
  }
  if (harshCold || strongWind) {
    return `${base} Cold/windy drafts across Keskustori may cause visitors to cluster near sheltered glögi/food tents.`;
  }
  return base;
}

export function evaluateWeatherAdvisories(
  weather: WeatherSnapshot | null,
  risingAreas: EvaluatedArea[],
  latestTotal = 0,
): OperationalAdvisory[] {
  if (!weather || weather.source === 'unavailable') return [];

  const advisories: OperationalAdvisory[] = [];
  const temp = weather.temperatureC;
  const wind = weather.windSpeedMs;
  const chill = weather.windChillC ?? temp;

  if (temp !== null && temp >= -3 && temp <= 2) {
    const heavyFootTraffic = latestTotal >= 300 || risingAreas.length > 0;
    advisories.push({
      id: 'weather-freeze-thaw',
      category: 'weather-freeze-thaw',
      severity: heavyFootTraffic ? 'high' : 'medium',
      title: `Freeze-thaw surface check (${temp}°C)`,
      reason: heavyFootTraffic
        ? `Temperature is ${temp}°C with heavy foot traffic (${latestTotal} people / 15 min), which compacts snow into slick ice or slush.`
        : `Downtown ${weather.stationName} reports ${temp}°C — near-freezing conditions can create slippery patches.`,
      recommendation:
        'Check busy walkways for gritting/sanding needs and verify that slush or queues are not obstructing strollers and mobility aids.',
    });
  }

  if (chill !== null && chill <= -15) {
    advisories.push({
      id: 'weather-extreme-cold',
      category: 'weather-cold',
      severity: 'high',
      title: `Severe cold stress (feels like ${chill}°C)`,
      reason: `Temperature ${temp}°C with ${wind ?? 0} m/s wind produces a ${chill}°C wind chill.`,
      recommendation:
        'Shorten outdoor steward rotations (30–45 min), keep hot-drink/warm-up zones clearly visible, and check walkways for ice.',
    });
  } else if (chill !== null && chill <= -10) {
    advisories.push({
      id: 'weather-cold-comfort',
      category: 'weather-cold',
      severity: 'medium',
      title: `Cold winter conditions (feels like ${chill}°C)`,
      reason: `Downtown ${weather.stationName} reports ${temp}°C (wind chill ${chill}°C).`,
      recommendation:
        'Rotate outdoor stewards regularly and expect visitors to cluster around heated/sheltered food stalls.',
    });
  }

  if (wind !== null && wind >= 10) {
    advisories.push({
      id: 'weather-high-wind',
      category: 'weather-wind',
      severity: 'high',
      title: `Strong wind advisory (${wind} m/s)`,
      reason: `Sustained wind speed reached ${wind} m/s at ${weather.stationName}.`,
      recommendation:
        'Inspect temporary market signage, canopies, and light stall fixtures; prioritize sheltered walkways for visitor guidance.',
    });
  } else if (wind !== null && wind >= 6) {
    advisories.push({
      id: 'weather-brisk-wind',
      category: 'weather-wind',
      severity: 'medium',
      title: `Brisk wind (${wind} m/s)`,
      reason: `Wind speed is ${wind} m/s at ${weather.stationName}.`,
      recommendation:
        'Check loose stall covers and signage, and expect heavier foot traffic along wind-sheltered sides of Keskustori.',
    });
  }

  if (risingAreas.length > 0 && ((chill !== null && chill <= -10) || (wind !== null && wind >= 6))) {
    advisories.push({
      id: 'combined-weather-surge',
      category: 'combined-weather-surge',
      severity: 'high',
      title: `Combined surge + winter weather (${risingAreas.map((a) => a.name).join(', ')})`,
      reason: `Pedestrian counts are rising while wind chill is ${chill ?? 'N/A'}°C and wind is ${wind ?? 'N/A'} m/s.`,
      recommendation:
        'Prioritize an immediate steward check on rising corridors; visitors tend to bunch in sheltered pinch points during harsh cold or wind.',
    });
  }

  return advisories;
}

export function evaluateSnapshot(
  readings: PedestrianReading[],
  weather: WeatherSnapshot | null,
  getAlertState: (areaId: string) => AlertActionState,
): EvaluationResult {
  const grouped = new Map<string, PedestrianReading[]>();
  for (const reading of readings) {
    const list = grouped.get(reading.areaId) ?? [];
    list.push(reading);
    grouped.set(reading.areaId, list);
  }

  const areas: EvaluatedArea[] = [];
  const alerts: OperationalAlert[] = [];
  const advisories: OperationalAdvisory[] = [];
  let timestamps: string[] = [];

  const harshWeather = (weather?.windChillC ?? 0) <= -10 || (weather?.windSpeedMs ?? 0) >= 6;

  for (const [areaId, areaReadings] of grouped) {
    areaReadings.sort((a, b) =>
      (a.bucketIso ?? a.timestamp).localeCompare(b.bucketIso ?? b.timestamp),
    );
    timestamps = areaReadings.map((r) => r.timestamp);

    const latestReading = areaReadings.at(-1);
    if (!latestReading) continue;

    const counts = areaReadings.map((r) => r.peoplePer15Min);
    const previous = areaReadings.at(-2)?.peoplePer15Min ?? 0;
    const latest = latestReading.peoplePer15Min;
    const offline = Boolean(latestReading.offline);
    const sampleCount = latestReading.sampleCount ?? 15;
    const changePercent = previous > 0 ? Math.round(((latest - previous) / previous) * 100) : 0;
    const rising = !offline && isRising(previous, latest);
    const projection = projectNextIntervals(counts, offline);

    const area: EvaluatedArea = {
      id: areaId,
      name: latestReading.areaName,
      sensorId: latestReading.sensorId,
      direction: latestReading.direction,
      mapSlot: latestReading.mapSlot ?? 'center-plaza',
      readings: counts,
      latestCount: latest,
      previousCount: previous,
      changePercent,
      rising,
      offline,
      sampleCount,
      projection,
    };
    areas.push(area);

    if (offline) {
      advisories.push({
        id: `sensor-health-${areaId}`,
        category: 'sensor-health',
        severity: 'medium',
        areaId,
        title: `Sensor signal weak/offline in ${area.name}`,
        reason: `Only ${sampleCount}/15 one-minute samples received in the latest interval. Automated rising-activity alerts are suppressed to avoid false positives.`,
        recommendation: `Have a steward check ${area.name} visually instead of relying on sensor readings until signal recovers.`,
      });
    } else if (rising) {
      const state = getAlertState(areaId);
      alerts.push({
        id: areaId,
        areaId,
        areaName: area.name,
        severity: harshWeather || changePercent >= 45 ? 'high' : 'medium',
        title: `Pedestrian activity rising in ${area.name}`,
        recommendation: buildStewardRecommendation(area, weather),
        latestCount: latest,
        previousCount: previous,
        changePercent,
        timestamp: latestReading.timestamp,
        acknowledged: state.acknowledged,
        resolved: state.resolved,
      });
    }
  }

  const risingAreas = areas.filter((a) => a.rising);
  const latestTotal = areas.reduce((sum, a) => sum + (a.offline ? 0 : a.latestCount), 0);
  advisories.push(...evaluateWeatherAdvisories(weather, risingAreas, latestTotal));

  return {
    timestamps,
    areas,
    latestTotal,
    alerts: alerts.filter((a) => !a.resolved),
    advisories,
    weather,
    rule: `Flag an area when its latest 15-minute sample is at least ${RISING_THRESHOLD_PERCENT}% above the preceding sample (baseline ≥ ${MIN_BASELINE_FOR_RISE} people) and sensor signal is healthy.`,
    rulePercent: RISING_THRESHOLD_PERCENT,
  };
}
