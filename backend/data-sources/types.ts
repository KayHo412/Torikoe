export type SensorKind =
  | 'pedestrian'
  | 'weather_temp'
  | 'weather_wind'
  | 'weather_wind_chill'
  | 'weather_rain'
  | 'bus'
  | 'bicycle'
  | 'roadway_pedestrian'
  | 'unknown';

export type MapSlot =
  | 'northwest-entrance'
  | 'northeast-entrance'
  | 'southeast-entrance'
  | 'southwest-entrance'
  | 'south-bike'
  | 'north-bike'
  | 'center-plaza'
  | 'ambient';

export interface SensorDefinition {
  sensorId: string;
  areaId: string;
  areaName: string;
  shortName: string;
  kind: SensorKind;
  corridorGroup: string;
  direction?: 'northbound' | 'southbound' | 'eastbound' | 'westbound' | 'ambient';
  mapSlot: MapSlot;
  unit: string;
  oppositeAreaId?: string;
}

export interface PedestrianReading {
  areaId: string;
  areaName: string;
  timestamp: string;
  peoplePer15Min: number;
  sensorId?: string;
  direction?: string;
  mapSlot?: MapSlot;
  sampleCount?: number;
  bucketIso?: string;
  offline?: boolean;
}

export interface WeatherSnapshot {
  timestamp: string;
  stationName: string;
  temperatureC: number | null;
  windSpeedMs: number | null;
  windChillC: number | null;
  tempSensorId?: string;
  windSensorId?: string;
  source: 'reality-twin-csv' | 'sandbox-override' | 'unavailable';
}

export interface DataGap {
  fromUtc: string;
  toUtc: string;
  durationMinutes: number;
}

export interface LoadedSensorSummary {
  fileName: string;
  sensorId: string;
  areaId: string;
  areaName: string;
  kind: SensorKind;
  direction?: string;
  unit: string;
  rowCount: number;
  firstTimestampUtc: string;
  lastTimestampUtc: string;
  gaps: DataGap[];
  registered: boolean;
}

export interface LoadedFileGap {
  sensorId?: string;
  from: string;
  to: string;
}

export interface LoadedFileSummary {
  fileName: string;
  sensorIds: string[];
  rowCount: number;
  firstTimestamp?: string;
  lastTimestamp?: string;
  gaps: LoadedFileGap[];
}

export interface FullDaySeriesResponse {
  sourceLabel: string;
  slots: Array<{
    index: number;
    timestamp: string;
    bucketIso: string;
  }>;
  areas: Array<{
    id: string;
    name: string;
    mapSlot: MapSlot;
    counts: Array<number | null>;
  }>;
}

export interface ReplaySlotSummary {
  index: number;
  timestamp: string;
  bucketIso: string;
  totalPeoplePer15Min: number;
  risingAreaIds: string[];
  alertCount: number;
  temperatureC: number | null;
  windSpeedMs: number | null;
}

/** Replaceable contract for simulated, CSV, or API-backed pedestrian readings. */
export interface PedestrianDataSource {
  readonly label: string;
  readonly isSimulated: boolean;
  getReadings(options?: { at?: string; index?: number }): PedestrianReading[];
  getWeather?(options?: { at?: string; index?: number }): WeatherSnapshot | null;
  getAvailableTimestamps?(): string[];
  getDefaultTimestamp?(): string;
  getLoadedSensors?(): LoadedSensorSummary[];
  reload?(): void;
}
