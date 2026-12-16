import { computeWindChillC, detectTransitSurge } from './data-sources/reality-twin-csv.js';
import type {
  PedestrianReading,
  TransitSnapshot,
  WeatherSnapshot,
  WeatherStationReading,
} from './data-sources/types.js';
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

export interface TransitOverride {
  busesPer15Min?: number;
  tramsPer15Min?: number;
}

export interface MicroClimateOverride {
  /** Extra wind exposure (m/s) on the open square vs. sheltered side (0–6 m/s). */
  exposedWindDeltaMs?: number;
}

export interface SimulationRequest {
  /** Optional Today's Data timestamp to start from (e.g., "15:30" or "16:15"). */
  baseTimestamp?: string;
  /** Optional named jury preset. Custom overrides merge on top of the preset. */
  presetId?: string;
  areaOverrides?: Record<string, AreaOverride>;
  weatherOverrides?: WeatherOverride;
  transitOverrides?: TransitOverride;
  microClimateOverrides?: MicroClimateOverride;
}

export interface SandboxPreset {
  id: string;
  name: string;
  description: string;
  icon?: 'sun' | 'users' | 'snow' | 'zap' | 'wifi-off' | 'thermometer' | 'bus';
  baseTimestamp: string;
  areaOverrides: Record<string, AreaOverride>;
  weatherOverrides: WeatherOverride;
  transitOverrides?: TransitOverride;
  microClimateOverrides?: MicroClimateOverride;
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
    description: 'Calm real 15 Dec 15:30 baseline with all 4 Joulutori entrances flowing smoothly and mild winter breeze.',
    icon: 'sun',
    baseTimestamp: '15:30',
    areaOverrides: {},
    weatherOverrides: {},
    transitOverrides: {},
    microClimateOverrides: {},
  },
  {
    id: 'walkway-surge',
    name: 'Northwest Surge (+65)',
    description: 'Simulates a sudden +65 pedestrian wave at Northwest Entrance to trigger a steward check and alternate-route planning.',
    icon: 'users',
    baseTimestamp: '15:30',
    areaOverrides: {
      'northwest-entrance': { deltaPeople: 65 },
    },
    weatherOverrides: {},
    transitOverrides: {},
    microClimateOverrides: {},
  },
  {
    id: 'transit-wave',
    name: 'Transit Wave (Bus + Ratikka)',
    description: 'Simulates 12 buses + 4 Ratikka trams arriving at Keskustori D in 15 min — triggering a 10-min early surge warning for Southeast Entrance.',
    icon: 'bus',
    baseTimestamp: '15:30',
    areaOverrides: {},
    weatherOverrides: {},
    transitOverrides: {
      busesPer15Min: 12,
      tramsPer15Min: 4,
    },
    microClimateOverrides: {},
  },
  {
    id: 'arctic-gust',
    name: 'Arctic Wind (−15°C, 9 m/s)',
    description: 'Drops temperature to −15°C and increases wind to 9 m/s with cross-square wind spread across 3 downtown Sensorihubi weather stations.',
    icon: 'snow',
    baseTimestamp: '15:30',
    areaOverrides: {},
    weatherOverrides: {
      temperatureC: -15,
      windSpeedMs: 9,
    },
    transitOverrides: {},
    microClimateOverrides: {
      exposedWindDeltaMs: 4.5,
    },
  },
  {
    id: 'peak-winter-rush',
    name: 'Combined Peak Rush',
    description: 'Combines surges at Northwest (+80) and Southeast (+50) with −12°C wind chill, 7.5 m/s wind, and 11 arriving buses.',
    icon: 'zap',
    baseTimestamp: '15:30',
    areaOverrides: {
      'northwest-entrance': { deltaPeople: 80 },
      'southeast-entrance': { deltaPeople: 50 },
    },
    weatherOverrides: {
      temperatureC: -12,
      windSpeedMs: 7.5,
    },
    transitOverrides: {
      busesPer15Min: 11,
      tramsPer15Min: 3,
    },
    microClimateOverrides: {
      exposedWindDeltaMs: 3.5,
    },
  },
  {
    id: 'freeze-thaw-rush',
    name: 'Freeze-Thaw Slush (−1°C)',
    description: 'Near-freezing temperature (−1°C) with busy entrances (+60 Northwest, +40 Southeast) triggering gritting and Difficult stroller passability.',
    icon: 'thermometer',
    baseTimestamp: '15:30',
    areaOverrides: {
      'northwest-entrance': { deltaPeople: 60 },
      'southeast-entrance': { deltaPeople: 40 },
    },
    weatherOverrides: {
      temperatureC: -1,
      windSpeedMs: 2.5,
    },
    transitOverrides: {},
    microClimateOverrides: {},
  },
  {
    id: 'sensor-dropout',
    name: 'Sensor Dropout',
    description: 'Simulates an offline sensor at Northwest Entrance during the 16:15 peak to show false-alert suppression.',
    icon: 'wifi-off',
    baseTimestamp: '16:15',
    areaOverrides: {
      'northwest-entrance': { forceOffline: true },
    },
    weatherOverrides: {},
    transitOverrides: {},
    microClimateOverrides: {},
  },
];

/**
 * In What-If Sandbox only, append calm simulated baselines for Northeast & Southwest
 * Entrances when their physical Reality Twin sensors are not yet loaded from CSV.
 * Real CSVs automatically take precedence as soon as they are dropped in.
 */
export function appendSandboxEntrances(baseReadings: PedestrianReading[]): PedestrianReading[] {
  const existingAreaIds = new Set(baseReadings.map((r) => r.areaId));
  const candidates: Array<{
    areaId: string;
    areaName: string;
    mapSlot: 'northeast-entrance' | 'southwest-entrance';
    sensorId: string;
    direction: string;
    scale: number;
    offsets: number[];
  }> = [
    {
      areaId: 'northeast-entrance',
      areaName: 'Northeast Entrance',
      mapSlot: 'northeast-entrance',
      sensorId: 'SIM-NE-02',
      direction: 'eastbound',
      scale: 0.56,
      offsets: [-3, -1, 1, 0, 2],
    },
    {
      areaId: 'southwest-entrance',
      areaName: 'Southwest Entrance',
      mapSlot: 'southwest-entrance',
      sensorId: 'SIM-SW-04',
      direction: 'westbound',
      scale: 0.42,
      offsets: [-2, 0, -1, 1, 2],
    },
  ];
  const missingDefs = candidates.filter((d) => !existingAreaIds.has(d.areaId));

  if (!missingDefs.length || !baseReadings.length) {
    return baseReadings;
  }

  // Extract ordered unique timestamps from real readings
  const slotMap = new Map<string, { timestamp: string; bucketIso?: string; sum: number; count: number }>();
  for (const r of baseReadings) {
    const key = r.bucketIso ?? r.timestamp;
    const entry = slotMap.get(key) ?? { timestamp: r.timestamp, bucketIso: r.bucketIso, sum: 0, count: 0 };
    if (!r.offline) {
      entry.sum += r.peoplePer15Min;
      entry.count += 1;
    }
    slotMap.set(key, entry);
  }
  const slots = Array.from(slotMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([, v]) => v);

  const avgBase =
    slots.reduce((acc, s) => acc + (s.count > 0 ? s.sum / s.count : 120), 0) / Math.max(1, slots.length);

  const synthetic: PedestrianReading[] = [];
  for (const def of missingDefs) {
    const steadyLevel = Math.max(45, Math.round(avgBase * def.scale));
    slots.forEach((slot, idx) => {
      const offset = def.offsets[idx % def.offsets.length];
      synthetic.push({
        areaId: def.areaId,
        areaName: def.areaName,
        timestamp: slot.timestamp,
        bucketIso: slot.bucketIso,
        peoplePer15Min: Math.max(20, steadyLevel + offset),
        sensorId: def.sensorId,
        direction: def.direction,
        mapSlot: def.mapSlot,
        sampleCount: 15,
        offline: false,
        simulatedBaseline: true,
      });
    });
  }

  return [...baseReadings, ...synthetic];
}

function buildSimulatedWeatherStations(
  baseStations: WeatherStationReading[],
  simWeather: WeatherSnapshot,
  exposedWindDeltaMs: number,
): WeatherStationReading[] {
  const temp = simWeather.temperatureC ?? -5;
  const openWind = Math.max(0, simWeather.windSpeedMs ?? 2);

  if (exposedWindDeltaMs <= 0 && baseStations.length >= 2) {
    return baseStations;
  }

  // When a cross-square wind spread is active (or in Sandbox comparison), model 3 known Sensorihubi stations
  const spread = Math.max(0, exposedWindDeltaMs);
  if (spread === 0) {
    return [
      {
        stationId: 'sensorihubi-20',
        stationName: simWeather.stationName || 'Sensorihubi 20',
        zone: 'Keskustori Open Square',
        temperatureC: temp,
        windSpeedMs: Number(openWind.toFixed(1)),
        windChillC: computeWindChillC(temp, openWind),
        source: simWeather.source === 'sandbox-override' ? 'sandbox-override' : 'reality-twin-csv',
      },
    ];
  }

  const shelteredWind = Number(Math.max(0.5, openWind - spread).toFixed(1));
  const midWind = Number(Math.max(0.5, openWind - spread * 0.45).toFixed(1));
  const exposedWind = Number(openWind.toFixed(1));

  return [
    {
      stationId: 'sensorihubi-20',
      stationName: 'Sensorihubi 20',
      zone: 'Keskustori Open Square (exposed)',
      temperatureC: temp,
      windSpeedMs: exposedWind,
      windChillC: computeWindChillC(temp, exposedWind),
      source: 'sandbox-override',
    },
    {
      stationId: 'sensorihubi-24',
      stationName: 'Sensorihubi 24',
      zone: 'Koskipuisto Breeze',
      temperatureC: Number((temp - 0.3).toFixed(1)),
      windSpeedMs: midWind,
      windChillC: computeWindChillC(temp - 0.3, midWind),
      source: 'sandbox-override',
    },
    {
      stationId: 'sensorihubi-14',
      stationName: 'Sensorihubi 14',
      zone: 'Frenckell Courtyard (sheltered)',
      temperatureC: Number((temp + 0.5).toFixed(1)),
      windSpeedMs: shelteredWind,
      windChillC: computeWindChillC(temp + 0.5, shelteredWind),
      source: 'sandbox-override',
    },
  ];
}

export function runSandboxSimulation(
  rawBaseReadings: PedestrianReading[],
  baseWeather: WeatherSnapshot | null,
  request: SimulationRequest,
  resolvedBaseTimestamp: string,
  baseExtras?: {
    transit?: TransitSnapshot | null;
    weatherStations?: WeatherStationReading[];
  },
): SandboxResult {
  const preset = request.presetId
    ? SANDBOX_PRESETS.find((p) => p.id === request.presetId) ?? null
    : null;

  // Include all 4 official Joulutori entrances in Sandbox (real CSVs for NW/SE, calm simulated baseline for NE/SW)
  const baseReadings = appendSandboxEntrances(rawBaseReadings);

  // Client-supplied override maps are authoritative so resetting or clearing individual sliders always works.
  const mergedAreaOverrides: Record<string, AreaOverride> =
    request.areaOverrides !== undefined ? request.areaOverrides : (preset?.areaOverrides ?? {});

  const mergedWeatherOverrides: WeatherOverride =
    request.weatherOverrides !== undefined ? request.weatherOverrides : (preset?.weatherOverrides ?? {});

  const mergedTransitOverrides: TransitOverride =
    request.transitOverrides !== undefined ? request.transitOverrides : (preset?.transitOverrides ?? {});

  const mergedMicroClimateOverrides: MicroClimateOverride =
    request.microClimateOverrides !== undefined
      ? request.microClimateOverrides
      : (preset?.microClimateOverrides ?? {});

  const noState = () => ({ acknowledged: false, resolved: false });
  const baselineEval = evaluateSnapshot(baseReadings, baseWeather, noState, baseExtras);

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

  const baseTransit = baseExtras?.transit ?? null;
  const hasTransitOverride =
    mergedTransitOverrides.busesPer15Min !== undefined || mergedTransitOverrides.tramsPer15Min !== undefined;

  const simBuses = mergedTransitOverrides.busesPer15Min ?? baseTransit?.busesPer15Min ?? null;
  const simTrams = mergedTransitOverrides.tramsPer15Min ?? baseTransit?.tramsPer15Min ?? null;
  const simPublicTotal = simBuses !== null || simTrams !== null ? (simBuses ?? 0) + (simTrams ?? 0) : null;
  const simTransitSurge = detectTransitSurge(simBuses, baseTransit?.previousBusesPer15Min ?? null, simTrams);

  const simulatedTransit: TransitSnapshot | null =
    hasTransitOverride || baseTransit
      ? {
          timestamp: resolvedBaseTimestamp,
          busesPer15Min: simBuses,
          previousBusesPer15Min: baseTransit?.previousBusesPer15Min ?? null,
          tramsPer15Min: simTrams,
          previousTramsPer15Min: baseTransit?.previousTramsPer15Min ?? null,
          carsPer15Min: baseTransit?.carsPer15Min ?? null,
          publicTransitTotal: simPublicTotal,
          surgeDetected: simTransitSurge,
          estimatedWaveEtaMin: simTransitSurge ? 10 : null,
          source: hasTransitOverride ? 'sandbox-override' : (baseTransit?.source ?? 'unavailable'),
        }
      : null;

  const exposedWindDeltaMs = mergedMicroClimateOverrides.exposedWindDeltaMs ?? 0;
  const simulatedStations = buildSimulatedWeatherStations(
    baseExtras?.weatherStations ?? [],
    simulatedWeather,
    exposedWindDeltaMs,
  );

  const simEval = evaluateSnapshot(simulatedReadings, simulatedWeather, noState, {
    transit: simulatedTransit,
    weatherStations: simulatedStations,
  });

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
