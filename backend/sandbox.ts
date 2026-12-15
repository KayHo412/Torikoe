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
  icon?: 'sun' | 'users' | 'snow' | 'zap' | 'wifi-off' | 'thermometer';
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
    name: 'Normal Afternoon',
    description: 'Calm real 15 Dec 15:30 baseline with no rising corridors and mild winter breeze.',
    icon: 'sun',
    baseTimestamp: '15:30',
    areaOverrides: {},
    weatherOverrides: {},
  },
  {
    id: 'walkway-surge',
    name: 'Walkway Surge (+65 North)',
    description: 'Simulates a sudden +65 pedestrian wave on Keskustori D North Walkway to trigger a steward check and alternate-route planning.',
    icon: 'users',
    baseTimestamp: '15:30',
    areaOverrides: {
      'keskustori-d-north-westbound': { deltaPeople: 65 },
    },
    weatherOverrides: {},
  },
  {
    id: 'arctic-gust',
    name: 'Arctic Wind (−15°C, 9 m/s)',
    description: 'Drops temperature to −15°C and increases wind to 9 m/s to show cold-stress, shelter-clustering, and wind advisories.',
    icon: 'snow',
    baseTimestamp: '15:30',
    areaOverrides: {},
    weatherOverrides: {
      temperatureC: -15,
      windSpeedMs: 9,
    },
  },
  {
    id: 'peak-winter-rush',
    name: 'Combined Peak Rush',
    description: 'Combines surges on North Walkway (+80) and Tuomiokirkonkatu (+50) with −12°C temperature and 7.5 m/s wind.',
    icon: 'zap',
    baseTimestamp: '15:30',
    areaOverrides: {
      'keskustori-d-north-westbound': { deltaPeople: 80 },
      'tuomiokirkonkatu-30-northbound': { deltaPeople: 50 },
    },
    weatherOverrides: {
      temperatureC: -12,
      windSpeedMs: 7.5,
    },
  },
  {
    id: 'freeze-thaw-rush',
    name: 'Freeze-Thaw Slush (−1°C)',
    description: 'Near-freezing temperature (−1°C) with busy walkways (+60 North, +40 South) to trigger gritting and stroller/accessibility advisories.',
    icon: 'thermometer',
    baseTimestamp: '15:30',
    areaOverrides: {
      'keskustori-d-north-westbound': { deltaPeople: 60 },
      'keskustori-d-south-eastbound': { deltaPeople: 40 },
    },
    weatherOverrides: {
      temperatureC: -1,
      windSpeedMs: 2.5,
    },
  },
  {
    id: 'sensor-dropout',
    name: 'Sensor Dropout',
    description: 'Simulates an offline sensor on Keskustori D North Walkway during the 16:15 peak to show false-alert suppression.',
    icon: 'wifi-off',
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

  // Client-supplied override maps are authoritative so resetting or clearing individual sliders always works.
  const mergedAreaOverrides: Record<string, AreaOverride> =
    request.areaOverrides !== undefined ? request.areaOverrides : (preset?.areaOverrides ?? {});

  const mergedWeatherOverrides: WeatherOverride =
    request.weatherOverrides !== undefined ? request.weatherOverrides : (preset?.weatherOverrides ?? {});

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
