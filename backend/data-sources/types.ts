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
  | 'north-walkway'
  | 'south-walkway'
  | 'east-street'
  | 'west-corridor'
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
