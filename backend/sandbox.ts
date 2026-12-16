import { computeWindChillC } from './data-sources/reality-twin-csv.js';
import type { MapSlot, PedestrianReading, WeatherSnapshot } from './data-sources/types.js';
import { evaluateSnapshot, type EvaluationResult } from './rules.js';

export interface AreaOverride {
  /** Direct simulated crowd count for the current 15-min interval (0–300). */
  targetCount?: number;
  /** Optional relative delta for backward compatibility. */
  deltaPeople?: number;
  /** Simulate an offline sensor dropout to show false-alert suppression. */
  forceOffline?: boolean;
}

export interface WeatherOverride {
  temperatureC?: number;
  windSpeedMs?: number;
}

export interface SimulationRequest {
  /** Optional named scenario preset. Custom overrides merge on top. */
  presetId?: string;
  areaOverrides?: Record<string, AreaOverride>;
  weatherOverrides?: WeatherOverride;
}

export interface SandboxPreset {
  id: string;
  name: string;
  description: string;
  icon?: 'sun' | 'users' | 'snow' | 'zap' | 'wifi-off' | 'thermometer';
  areaOverrides: Record<string, AreaOverride>;
  weatherOverrides: WeatherOverride;
}

export interface SandboxResult extends EvaluationResult {
  sourceLabel: string;
  isSimulated: true;
  presetApplied: string | null;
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

export const PURE_SIM_CALM_COUNT = 80;
export const PURE_SIM_DEFAULT_TEMP_C = -4.0;
export const PURE_SIM_DEFAULT_WIND_MS = 2.0;

const SIM_ENTRANCES: Array<{
  areaId: string;
  areaName: string;
  mapSlot: MapSlot;
  sensorId: string;
  direction: string;
  calmHistory: [number, number, number, number];
}> = [
  {
    areaId: 'northwest-entrance',
    areaName: 'Northwest Entrance',
    mapSlot: 'northwest-entrance',
    sensorId: 'SIM-NW-01',
    direction: 'westbound',
    calmHistory: [78, 79, 80, 80],
  },
  {
    areaId: 'northeast-entrance',
    areaName: 'Northeast Entrance',
    mapSlot: 'northeast-entrance',
    sensorId: 'SIM-NE-02',
    direction: 'eastbound',
    calmHistory: [76, 78, 79, 80],
  },
  {
    areaId: 'southeast-entrance',
    areaName: 'Southeast Entrance',
    mapSlot: 'southeast-entrance',
    sensorId: 'SIM-SE-03',
    direction: 'eastbound',
    calmHistory: [79, 80, 79, 80],
  },
  {
    areaId: 'southwest-entrance',
    areaName: 'Southwest Entrance',
    mapSlot: 'southwest-entrance',
    sensorId: 'SIM-SW-04',
    direction: 'westbound',
    calmHistory: [77, 78, 80, 80],
  },
];

const SIM_STEPS = ['T−60m', 'T−45m', 'T−30m', 'T−15m', 'Now'] as const;

export const SANDBOX_PRESETS: SandboxPreset[] = [
  {
    id: 'calm-market',
    name: 'Calm Market',
    description: 'Balanced 80 people / 15 min across all 4 entrances with mild winter weather (−4°C, 2 m/s).',
    icon: 'sun',
    areaOverrides: {
      'northwest-entrance': { targetCount: 80 },
      'northeast-entrance': { targetCount: 80 },
      'southeast-entrance': { targetCount: 80 },
      'southwest-entrance': { targetCount: 80 },
    },
    weatherOverrides: {
      temperatureC: -4,
      windSpeedMs: 2,
    },
  },
  {
    id: 'northwest-surge',
    name: 'Northwest Surge',
    description: 'Sudden crowd wave at Northwest Entrance (210 / 15 min) — triggers steward guidance and dynamic robot rerouting.',
    icon: 'users',
    areaOverrides: {
      'northwest-entrance': { targetCount: 210 },
      'northeast-entrance': { targetCount: 80 },
      'southeast-entrance': { targetCount: 80 },
      'southwest-entrance': { targetCount: 80 },
    },
    weatherOverrides: {
      temperatureC: -4,
      windSpeedMs: 2,
    },
  },
  {
    id: 'arctic-wind',
    name: 'Arctic Wind (−15°C, 9 m/s)',
    description: 'Harsh −15°C cold and 9 m/s wind (−25.3°C wind chill) — triggers cold-stress steward rotations and robot HOLD.',
    icon: 'snow',
    areaOverrides: {
      'northwest-entrance': { targetCount: 80 },
      'northeast-entrance': { targetCount: 80 },
      'southeast-entrance': { targetCount: 80 },
      'southwest-entrance': { targetCount: 80 },
    },
    weatherOverrides: {
      temperatureC: -15,
      windSpeedMs: 9,
    },
  },
  {
    id: 'freeze-thaw-slush',
    name: 'Freeze-Thaw Slush (−1°C)',
    description: 'Near-freezing slush (−1°C) with busy Northwest (175) & Southeast (165) entrances — triggers gritting & Difficult stroller alert.',
    icon: 'thermometer',
    areaOverrides: {
      'northwest-entrance': { targetCount: 175 },
      'northeast-entrance': { targetCount: 80 },
      'southeast-entrance': { targetCount: 165 },
      'southwest-entrance': { targetCount: 80 },
    },
    weatherOverrides: {
      temperatureC: -1,
      windSpeedMs: 2.5,
    },
  },
  {
    id: 'peak-winter-rush',
    name: 'Peak Winter Rush',
    description: 'Heavy surges at Northwest (230) and Southeast (195) combined with −12°C cold and 7.5 m/s wind.',
    icon: 'zap',
    areaOverrides: {
      'northwest-entrance': { targetCount: 230 },
      'northeast-entrance': { targetCount: 80 },
      'southeast-entrance': { targetCount: 195 },
      'southwest-entrance': { targetCount: 80 },
    },
    weatherOverrides: {
      temperatureC: -12,
      windSpeedMs: 7.5,
    },
  },
  {
    id: 'sensor-dropout',
    name: 'Sensor Dropout',
    description: 'Northwest sensor goes offline while Northeast rises (145) — suppresses false alerts and routes Puhdas-01 around unverified areas.',
    icon: 'wifi-off',
    areaOverrides: {
      'northwest-entrance': { targetCount: 0, forceOffline: true },
      'northeast-entrance': { targetCount: 145 },
      'southeast-entrance': { targetCount: 80 },
      'southwest-entrance': { targetCount: 80 },
    },
    weatherOverrides: {
      temperatureC: -4,
      windSpeedMs: 2,
    },
  },
];

function buildPureReadings(areaOverrides: Record<string, AreaOverride>): PedestrianReading[] {
  const readings: PedestrianReading[] = [];

  for (const ent of SIM_ENTRANCES) {
    const ov = areaOverrides[ent.areaId];
    const offline = Boolean(ov?.forceOffline);
    const target =
      typeof ov?.targetCount === 'number' && Number.isFinite(ov.targetCount)
        ? Math.max(0, Math.min(300, Math.round(ov.targetCount)))
        : typeof ov?.deltaPeople === 'number' && Number.isFinite(ov.deltaPeople)
          ? Math.max(0, Math.min(300, Math.round(PURE_SIM_CALM_COUNT + ov.deltaPeople)))
          : PURE_SIM_CALM_COUNT;

    const series = [...ent.calmHistory, offline ? 0 : target];
    SIM_STEPS.forEach((stepLabel, idx) => {
      const isLast = idx === SIM_STEPS.length - 1;
      readings.push({
        areaId: ent.areaId,
        areaName: ent.areaName,
        timestamp: stepLabel,
        bucketIso: `sim-${idx}`,
        peoplePer15Min: series[idx],
        sensorId: ent.sensorId,
        direction: ent.direction,
        mapSlot: ent.mapSlot,
        sampleCount: isLast && offline ? 0 : 15,
        offline: isLast && offline,
        simulatedBaseline: true,
      });
    });
  }

  return readings;
}

export function runSandboxSimulation(request: SimulationRequest): SandboxResult {
  const preset = request.presetId
    ? SANDBOX_PRESETS.find((p) => p.id === request.presetId) ?? null
    : null;

  const mergedAreaOverrides: Record<string, AreaOverride> =
    request.areaOverrides !== undefined ? request.areaOverrides : (preset?.areaOverrides ?? {});

  const mergedWeatherOverrides: WeatherOverride =
    request.weatherOverrides !== undefined ? request.weatherOverrides : (preset?.weatherOverrides ?? {});

  const noState = () => ({ acknowledged: false, resolved: false });

  // Calm pure baseline for delta stats (zero coupling to real CSV files)
  const calmWeather: WeatherSnapshot = {
    timestamp: 'Now',
    stationName: 'Simulated weather',
    temperatureC: PURE_SIM_DEFAULT_TEMP_C,
    windSpeedMs: PURE_SIM_DEFAULT_WIND_MS,
    windChillC: computeWindChillC(PURE_SIM_DEFAULT_TEMP_C, PURE_SIM_DEFAULT_WIND_MS),
    source: 'sandbox-override',
  };
  const baselineEval = evaluateSnapshot(buildPureReadings({}), calmWeather, noState);

  const temperatureC = Number(
    (mergedWeatherOverrides.temperatureC ?? PURE_SIM_DEFAULT_TEMP_C).toFixed(1),
  );
  const windSpeedMs = Number(
    Math.max(0, mergedWeatherOverrides.windSpeedMs ?? PURE_SIM_DEFAULT_WIND_MS).toFixed(1),
  );

  const simulatedWeather: WeatherSnapshot = {
    timestamp: 'Now',
    stationName: 'Simulated weather',
    temperatureC,
    windSpeedMs,
    windChillC: computeWindChillC(temperatureC, windSpeedMs),
    source: 'sandbox-override',
  };

  const simEval = evaluateSnapshot(buildPureReadings(mergedAreaOverrides), simulatedWeather, noState);

  return {
    ...simEval,
    sourceLabel: 'WHAT-IF SANDBOX · PURE SIMULATION',
    isSimulated: true,
    presetApplied: preset?.id ?? null,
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
