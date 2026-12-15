import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { lookupSensor } from './sensor-registry.js';
import type {
  DataGap,
  FullDaySeriesResponse,
  LoadedFileSummary,
  LoadedSensorSummary,
  PedestrianDataSource,
  PedestrianReading,
  SensorDefinition,
  WeatherSnapshot,
} from './types.js';

interface RawCsvRow {
  timestampMs: number;
  timestampUtc: string;
  sensorId: string;
  value: number;
  unit: string;
}

interface BucketEntry {
  bucketIso: string;
  label: string;
  bucketStartMs: number;
  sum: number;
  sampleCount: number;
}

interface ParsedPedestrianSeries {
  definition: SensorDefinition;
  buckets: Map<string, BucketEntry>;
}

interface ParsedWeatherSeries {
  definition: SensorDefinition;
  rows: RawCsvRow[];
}

const TAMPERE_OFFSET_MINUTES = 120; // Europe/Helsinki winter time (EET, UTC+2)
const BUCKET_MS = 15 * 60 * 1000;
const WINDOW_SIZE = 5;
const GAP_THRESHOLD_MS = 45 * 60 * 1000;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatTampereDateTime(utcIso: string): string {
  const ms = Date.parse(utcIso);
  if (Number.isNaN(ms)) return utcIso;
  const local = new Date(ms + TAMPERE_OFFSET_MINUTES * 60 * 1000);
  const year = local.getUTCFullYear();
  const month = pad2(local.getUTCMonth() + 1);
  const day = pad2(local.getUTCDate());
  const hour = pad2(local.getUTCHours());
  const minute = pad2(local.getUTCMinutes());
  return `${year}-${month}-${day} ${hour}:${minute}`;
}

function formatTampereTime(utcIso: string): string {
  const ms = Date.parse(utcIso);
  if (Number.isNaN(ms)) return utcIso;
  const local = new Date(ms + TAMPERE_OFFSET_MINUTES * 60 * 1000);
  return `${pad2(local.getUTCHours())}:${pad2(local.getUTCMinutes())}`;
}

function toTampereBucket(timestampMs: number): { bucketIso: string; label: string; bucketStartMs: number } {
  const bucketStartMs = Math.floor(timestampMs / BUCKET_MS) * BUCKET_MS;
  const local = new Date(bucketStartMs + TAMPERE_OFFSET_MINUTES * 60 * 1000);
  const year = local.getUTCFullYear();
  const month = pad2(local.getUTCMonth() + 1);
  const day = pad2(local.getUTCDate());
  const hour = pad2(local.getUTCHours());
  const minute = pad2(local.getUTCMinutes());
  return {
    bucketIso: `${year}-${month}-${day}T${hour}:${minute}+02:00`,
    label: `${hour}:${minute}`,
    bucketStartMs,
  };
}

/** Standard meteorological wind chill (°C). Valid below ~10°C; returns temp when calm/warm. */
export function computeWindChillC(temperatureC: number | null, windSpeedMs: number | null): number | null {
  if (temperatureC === null) return null;
  if (windSpeedMs === null || windSpeedMs <= 0) return Number(temperatureC.toFixed(1));
  const windKmh = windSpeedMs * 3.6;
  if (temperatureC > 10 || windKmh < 4.8) {
    return Number(temperatureC.toFixed(1));
  }
  const wc =
    13.12 +
    0.6215 * temperatureC -
    11.37 * Math.pow(windKmh, 0.16) +
    0.3965 * temperatureC * Math.pow(windKmh, 0.16);
  return Number(wc.toFixed(1));
}

function parseCsvFile(filePath: string): RawCsvRow[] {
  const content = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
  const lines = content.split(/\r?\n/);
  const rows: RawCsvRow[] = [];

  for (let i = 1; i < lines.length; i += 1) {
    const line = lines[i]?.trim();
    if (!line) continue;
    const parts = line.split(',');
    if (parts.length < 3) continue;
    const timestampUtc = parts[0].trim();
    const sensorId = parts[1].trim();
    const value = Number(parts[2].trim());
    const unit = (parts[3] ?? '').trim();
    const timestampMs = Date.parse(timestampUtc);
    if (!sensorId || Number.isNaN(timestampMs) || Number.isNaN(value)) continue;
    rows.push({ timestampMs, timestampUtc, sensorId, value, unit });
  }

  rows.sort((a, b) => a.timestampMs - b.timestampMs);
  return rows;
}

function detectGaps(rows: RawCsvRow[]): DataGap[] {
  const gaps: DataGap[] = [];
  for (let i = 1; i < rows.length; i += 1) {
    const diff = rows[i].timestampMs - rows[i - 1].timestampMs;
    if (diff >= GAP_THRESHOLD_MS) {
      gaps.push({
        fromUtc: rows[i - 1].timestampUtc,
        toUtc: rows[i].timestampUtc,
        durationMinutes: Math.round(diff / 60000),
      });
    }
  }
  return gaps;
}

function nearestWeatherRow(rows: RawCsvRow[], targetMs: number): RawCsvRow | null {
  if (!rows.length) return null;
  let best = rows[0];
  let bestDist = Math.abs(rows[0].timestampMs - targetMs);
  for (let i = 1; i < rows.length; i += 1) {
    const dist = Math.abs(rows[i].timestampMs - targetMs);
    if (dist < bestDist) {
      best = rows[i];
      bestDist = dist;
    }
  }
  return best;
}

const DEFAULT_DATA_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../data/reality-twin',
);

export class RealityTwinCsvDataSource implements PedestrianDataSource {
  readonly label = 'REALITY TWIN CSV REPLAY · 15 DEC 2026';
  readonly isSimulated = false;

  private readonly dataDir: string;
  private pedestrianSeries: ParsedPedestrianSeries[] = [];
  private tempSeries: ParsedWeatherSeries | null = null;
  private windSeries: ParsedWeatherSeries | null = null;
  private loadedSensors: LoadedSensorSummary[] = [];
  private sharedBuckets: { bucketIso: string; label: string; bucketStartMs: number }[] = [];
  private defaultSlotIndex = 0;

  constructor(dataDir: string = DEFAULT_DATA_DIR) {
    this.dataDir = dataDir;
    this.reload();
  }

  hasPedestrianData(): boolean {
    return this.pedestrianSeries.length > 0 && this.sharedBuckets.length >= 2;
  }

  reload(): void {
    this.pedestrianSeries = [];
    this.tempSeries = null;
    this.windSeries = null;
    this.loadedSensors = [];
    this.sharedBuckets = [];

    if (!fs.existsSync(this.dataDir)) return;

    const csvFiles = fs
      .readdirSync(this.dataDir)
      .filter((name) => name.toLowerCase().endsWith('.csv'))
      .sort();

    let unknownCount = 0;

    for (const fileName of csvFiles) {
      const fullPath = path.join(this.dataDir, fileName);
      const rows = parseCsvFile(fullPath);
      if (!rows.length) continue;

      const sensorId = rows[0].sensorId;
      const unitHint = rows.find((r) => r.unit)?.unit ?? '';
      const { definition, registered } = lookupSensor(sensorId, unitHint, unknownCount);
      if (!registered) unknownCount += 1;

      this.loadedSensors.push({
        fileName,
        sensorId,
        areaId: definition.areaId,
        areaName: definition.areaName,
        kind: definition.kind,
        direction: definition.direction,
        unit: definition.unit,
        rowCount: rows.length,
        firstTimestampUtc: rows[0].timestampUtc,
        lastTimestampUtc: rows[rows.length - 1].timestampUtc,
        gaps: detectGaps(rows),
        registered,
      });

      if (definition.kind === 'pedestrian') {
        const buckets = new Map<string, BucketEntry>();
        for (const row of rows) {
          const { bucketIso, label, bucketStartMs } = toTampereBucket(row.timestampMs);
          const existing = buckets.get(bucketIso);
          if (existing) {
            existing.sum += row.value;
            existing.sampleCount += 1;
          } else {
            buckets.set(bucketIso, {
              bucketIso,
              label,
              bucketStartMs,
              sum: row.value,
              sampleCount: 1,
            });
          }
        }
        this.pedestrianSeries.push({ definition, buckets });
      } else if (definition.kind === 'weather_temp' && !this.tempSeries) {
        this.tempSeries = { definition, rows };
      } else if (definition.kind === 'weather_wind' && !this.windSeries) {
        this.windSeries = { definition, rows };
      }
    }

    if (!this.pedestrianSeries.length) return;

    // Build shared 15-min buckets on the primary daytime date (2026-12-15, full 15-min buckets where all corridors have samples)
    const firstSeries = this.pedestrianSeries[0];
    const shared: { bucketIso: string; label: string; bucketStartMs: number }[] = [];

    for (const [bucketIso, entry] of firstSeries.buckets) {
      const allPresent = this.pedestrianSeries.every((series) => {
        const b = series.buckets.get(bucketIso);
        return b !== undefined && b.sampleCount >= 10;
      });
      // Focus replay timeline on daytime market hours (11:00–19:30 local time on 2026-12-15)
      if (allPresent && bucketIso.startsWith('2026-12-15T')) {
        shared.push({
          bucketIso,
          label: entry.label,
          bucketStartMs: entry.bucketStartMs,
        });
      }
    }

    shared.sort((a, b) => a.bucketStartMs - b.bucketStartMs);
    this.sharedBuckets = shared;

    // Default to 16:15 Tampere time (clean real afternoon surge on Keskustori D North Walkway: 168 -> 228, +36%)
    const preferredIdx = shared.findIndex((b) => b.label === '16:15');
    this.defaultSlotIndex =
      preferredIdx >= WINDOW_SIZE - 1
        ? preferredIdx
        : Math.max(0, shared.length - 1);
  }

  private resolveEndIndex(options?: { at?: string; index?: number }): number {
    if (!this.sharedBuckets.length) return 0;
    if (options?.index !== undefined && Number.isInteger(options.index)) {
      return Math.min(Math.max(options.index, 0), this.sharedBuckets.length - 1);
    }
    if (options?.at) {
      const idx = this.sharedBuckets.findIndex(
        (b) => b.label === options.at || b.bucketIso === options.at,
      );
      if (idx !== -1) return idx;
    }
    return this.defaultSlotIndex;
  }

  getAvailableTimestamps(): string[] {
    return this.sharedBuckets.map((b) => b.label);
  }

  getAvailableBuckets(): { index: number; label: string; bucketIso: string; bucketStartMs: number }[] {
    return this.sharedBuckets.map((b, index) => ({ index, ...b }));
  }

  getDefaultTimestamp(): string {
    return this.sharedBuckets[this.defaultSlotIndex]?.label ?? '';
  }

  getLoadedSensors(): LoadedSensorSummary[] {
    return this.loadedSensors;
  }

  getLoadedFiles(): LoadedFileSummary[] {
    const byFile = new Map<string, LoadedFileSummary>();

    for (const s of this.loadedSensors) {
      const firstLocal = formatTampereDateTime(s.firstTimestampUtc);
      const lastLocal = formatTampereDateTime(s.lastTimestampUtc);
      const mappedGaps = s.gaps.map((g) => ({
        sensorId: s.sensorId,
        from: formatTampereTime(g.fromUtc),
        to: formatTampereTime(g.toUtc),
      }));

      const existing = byFile.get(s.fileName);
      if (existing) {
        if (!existing.sensorIds.includes(s.sensorId)) {
          existing.sensorIds.push(s.sensorId);
        }
        existing.rowCount += s.rowCount;
        if (existing.firstTimestamp && firstLocal < existing.firstTimestamp) {
          existing.firstTimestamp = firstLocal;
        }
        if (existing.lastTimestamp && lastLocal > existing.lastTimestamp) {
          existing.lastTimestamp = lastLocal;
        }
        existing.gaps.push(...mappedGaps);
      } else {
        byFile.set(s.fileName, {
          fileName: s.fileName,
          sensorIds: [s.sensorId],
          rowCount: s.rowCount,
          firstTimestamp: firstLocal,
          lastTimestamp: lastLocal,
          gaps: mappedGaps,
        });
      }
    }

    return Array.from(byFile.values());
  }

  getFullDaySeries(): FullDaySeriesResponse {
    const slots = this.sharedBuckets.map((b, index) => ({
      index,
      timestamp: b.label,
      bucketIso: b.bucketIso,
    }));

    const areas = this.pedestrianSeries.map((series) => ({
      id: series.definition.areaId,
      name: series.definition.areaName,
      mapSlot: series.definition.mapSlot,
      counts: this.sharedBuckets.map((bucket) => {
        const entry = series.buckets.get(bucket.bucketIso);
        if (!entry || entry.sampleCount < 5) return null;
        return Math.round(entry.sum);
      }),
    }));

    return {
      sourceLabel: this.label,
      slots,
      areas,
    };
  }

  getReadings(options?: { at?: string; index?: number }): PedestrianReading[] {
    if (!this.sharedBuckets.length) return [];
    const endIdx = this.resolveEndIndex(options);
    const startIdx = Math.max(0, endIdx - (WINDOW_SIZE - 1));
    const windowBuckets = this.sharedBuckets.slice(startIdx, endIdx + 1);

    const readings: PedestrianReading[] = [];
    for (const series of this.pedestrianSeries) {
      for (const bucket of windowBuckets) {
        const entry = series.buckets.get(bucket.bucketIso);
        readings.push({
          areaId: series.definition.areaId,
          areaName: series.definition.areaName,
          timestamp: bucket.label,
          bucketIso: bucket.bucketIso,
          peoplePer15Min: entry ? Math.round(entry.sum) : 0,
          sensorId: series.definition.sensorId,
          direction: series.definition.direction,
          mapSlot: series.definition.mapSlot,
          sampleCount: entry?.sampleCount ?? 0,
          offline: !entry || entry.sampleCount < 5,
        });
      }
    }
    return readings;
  }

  getWeather(options?: { at?: string; index?: number }): WeatherSnapshot | null {
    if (!this.sharedBuckets.length) return null;
    const endIdx = this.resolveEndIndex(options);
    const bucket = this.sharedBuckets[endIdx];
    const targetMs = bucket.bucketStartMs + BUCKET_MS / 2;

    const tempRow = this.tempSeries ? nearestWeatherRow(this.tempSeries.rows, targetMs) : null;
    const windRow = this.windSeries ? nearestWeatherRow(this.windSeries.rows, targetMs) : null;

    const temperatureC = tempRow ? Number(tempRow.value.toFixed(1)) : null;
    const windSpeedMs = windRow ? Number(windRow.value.toFixed(2)) : null;
    const windChillC = computeWindChillC(temperatureC, windSpeedMs);

    return {
      timestamp: bucket.label,
      stationName: this.tempSeries?.definition.shortName ?? this.windSeries?.definition.shortName ?? 'Sensorihubi 20',
      temperatureC,
      windSpeedMs,
      windChillC,
      tempSensorId: this.tempSeries?.definition.sensorId,
      windSensorId: this.windSeries?.definition.sensorId,
      source: tempRow || windRow ? 'reality-twin-csv' : 'unavailable',
    };
  }
}
