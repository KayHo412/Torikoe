import { computeWindChillC } from './data-sources/reality-twin-csv.js';
import type { PedestrianReading, WeatherSnapshot } from './data-sources/types.js';
import { evaluateSnapshot, type EvaluationResult } from './rules.js';

export interface AreaOverride {
  /** Add or subtract people in the latest 15-minute interval (e.g., +60). */
  deltaPeople?: number;
  /** Multiply the latest 15-minute interval count (e.g., 1.45 for +45%). */
  multiplier?: number;
  /** Simulate a weak/offline sensor dropout to show false-alert suppression. */
  forceOffline?: boolean;
}

export interface WeatherOverride {
  temperatureC?: number;
  windSpeedMs?: number;
}

export interface SimulationRequest {
  /** Optional Today's Data timestamp to start from (e.g., "15:30" or "16:15"). */
  baseTimestamp?: string;
  /** Optional named jury preset. Custom overrides merge on top of the preset. */
  presetId?: string;
  areaOverrides?: Record<string, AreaOverride>;
  weatherOverrides?: WeatherOverride;
}

export interface SandboxPreset {
  id: string;
  name: string;
  description: string;
  baseTimestamp: string;
  areaOverrides: Record<string, AreaOverride>;
  weatherOverrides: WeatherOverride;
}

export interface SandboxResult extends EvaluationResult {
  sourceLabel: string;
  isSimulated: true;
  presetApplied: string | null;
  baseTimestamp: string;
  baselineComparison: {
    baselineTotal: number;
    simulatedTotal: number;
    deltaTotal: number;
    baselineAlertCount: number;
    simulatedAlertCount: number;
    baselineWindChillC: number | null;
    simulatedWindChillC: number | null;
  };
}

export const SANDBOX_PRESETS: SandboxPreset[] = [
  {
    id: 'baseline-afternoon',
    name: 'Normal Afternoon (15:30 Baseline)',
    description: 'Calm real 15 Dec 15:30 baseline with no rising corridors and mild winter breeze.',
    baseTimestamp: '15:30',
    areaOverrides: {},
    weatherOverrides: {},
  },
  {
    id: 'walkway-surge',
    name: 'Walkway Surge (+45% South Walkway)',
    description: 'Simulates a sudden +45% pedestrian wave on Keskustori D South Walkway to trigger a steward check.',
    baseTimestamp: '15:30',
    areaOverrides: {
      'keskustori-d-south-eastbound': { multiplier: 1.45 },
    },
    weatherOverrides: {},
  },
  {
    id: 'arctic-gust',
    name: 'Arctic Wind (-15°C, 9 m/s)',
    description: 'Drops temperature to -15°C and increases wind to 9 m/s to show cold-stress and signage advisories.',
    baseTimestamp: '15:30',
    areaOverrides: {},
    weatherOverrides: {
      temperatureC: -15,
      windSpeedMs: 9,
    },
  },
  {
    id: 'peak-winter-rush',
    name: 'Combined Peak Rush + Harsh Weather',
    description: 'Combines a +50% surge on North Walkway with -12°C temperature and 7.5 m/s wind.',
    baseTimestamp: '15:30',
    areaOverrides: {
      'keskustori-d-north-westbound': { multiplier: 1.5 },
      'tuomiokirkonkatu-30-northbound': { deltaPeople: 40 },
    },
    weatherOverrides: {
      temperatureC: -12,
      windSpeedMs: 7.5,
    },
  },
  {
    id: 'freeze-thaw-rush',
    name: 'Freeze-Thaw Slush + Peak Crowd (-1°C)',
    description: 'Near-freezing temperature (-1°C) with busy walkways to trigger gritting and stroller/accessibility advisories.',
    baseTimestamp: '15:30',
    areaOverrides: {
      'keskustori-d-north-westbound': { multiplier: 1.4 },
      'keskustori-d-south-eastbound': { deltaPeople: 30 },
    },
    weatherOverrides: {
      temperatureC: -1,
      windSpeedMs: 2.5,
    },
  },
  {
    id: 'sensor-dropout',
    name: 'Sensor Dropout (Weak Signal)',
    description: 'Simulates an offline sensor on Keskustori D North Walkway to show false-alert suppression.',
    baseTimestamp: '16:15',
    areaOverrides: {
      'keskustori-d-north-westbound': { forceOffline: true },
    },
    weatherOverrides: {},
  },
];

export function runSandboxSimulation(
  baseReadings: PedestrianReading[],
  baseWeather: WeatherSnapshot | null,
  request: SimulationRequest,
  resolvedBaseTimestamp: string,
): SandboxResult {
  const preset = request.presetId
    ? SANDBOX_PRESETS.find((p) => p.id === request.presetId) ?? null
    : null;

  const mergedAreaOverrides: Record<string, AreaOverride> = {
    ...(preset?.areaOverrides ?? {}),
    ...(request.areaOverrides ?? {}),
  };

  const mergedWeatherOverrides: WeatherOverride = {
    ...(preset?.weatherOverrides ?? {}),
    ...(request.weatherOverrides ?? {}),
  };

  const noState = () => ({ acknowledged: false, resolved: false });
  const baselineEval = evaluateSnapshot(baseReadings, baseWeather, noState);

  // Determine the latest timestamp in each area so overrides adjust the current interval cleanly
  const latestTimestampByArea = new Map<string, string>();
  for (const r of baseReadings) {
    const key = r.bucketIso ?? r.timestamp;
    const prev = latestTimestampByArea.get(r.areaId);
    if (!prev || key > prev) {
      latestTimestampByArea.set(r.areaId, key);
    }
  }

  const simulatedReadings: PedestrianReading[] = baseReadings.map((reading) => {
    const override = mergedAreaOverrides[reading.areaId];
    const isLatest = (reading.bucketIso ?? reading.timestamp) === latestTimestampByArea.get(reading.areaId);
    if (!override || !isLatest) return { ...reading };

    let nextCount = reading.peoplePer15Min;
    if (typeof override.multiplier === 'number' && Number.isFinite(override.multiplier)) {
      nextCount = Math.round(nextCount * Math.max(0, override.multiplier));
    }
    if (typeof override.deltaPeople === 'number' && Number.isFinite(override.deltaPeople)) {
      nextCount = Math.max(0, Math.round(nextCount + override.deltaPeople));
    }

    return {
      ...reading,
      peoplePer15Min: override.forceOffline ? 0 : nextCount,
      offline: override.forceOffline ? true : reading.offline,
      sampleCount: override.forceOffline ? 0 : reading.sampleCount,
    };
  });

  const hasWeatherOverride =
    mergedWeatherOverrides.temperatureC !== undefined || mergedWeatherOverrides.windSpeedMs !== undefined;

  const temperatureC =
    mergedWeatherOverrides.temperatureC ?? baseWeather?.temperatureC ?? -5.0;
  const windSpeedMs =
    mergedWeatherOverrides.windSpeedMs ?? baseWeather?.windSpeedMs ?? 0.5;

  const simulatedWeather: WeatherSnapshot = {
    timestamp: baseWeather?.timestamp ?? resolvedBaseTimestamp,
    stationName: baseWeather?.stationName ?? 'Sensorihubi 20',
    temperatureC: Number(temperatureC.toFixed(1)),
    windSpeedMs: Number(Math.max(0, windSpeedMs).toFixed(2)),
    windChillC: computeWindChillC(temperatureC, Math.max(0, windSpeedMs)),
    tempSensorId: baseWeather?.tempSensorId,
    windSensorId: baseWeather?.windSensorId,
    source: hasWeatherOverride ? 'sandbox-override' : (baseWeather?.source ?? 'sandbox-override'),
  };

  const simEval = evaluateSnapshot(simulatedReadings, simulatedWeather, noState);

  return {
    ...simEval,
    sourceLabel: 'WHAT-IF SANDBOX · SIMULATED SCENARIO',
    isSimulated: true,
    presetApplied: preset?.id ?? null,
    baseTimestamp: resolvedBaseTimestamp,
    baselineComparison: {
      baselineTotal: baselineEval.latestTotal,
      simulatedTotal: simEval.latestTotal,
      deltaTotal: simEval.latestTotal - baselineEval.latestTotal,
      baselineAlertCount: baselineEval.alerts.length,
      simulatedAlertCount: simEval.alerts.length,
      baselineWindChillC: baselineEval.weather?.windChillC ?? null,
      simulatedWindChillC: simEval.weather?.windChillC ?? null,
    },
  };
}
