import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { lookupSensor } from './sensor-registry.js';
import type {
  AvailableDateOption,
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

function buildBuckets(rows: RawCsvRow[]): Map<string, BucketEntry> {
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
  return buckets;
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

const MONTH_ABBR = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const MONTH_TITLE = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MIN_SLOTS_FOR_DAY = 24; // At least 6 hours of shared 15-min slots to appear in the day switcher

function formatDateBadge(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  const month = MONTH_ABBR[monthIdx] ?? match[2];
  return `${day} ${month} ${year}`;
}

function formatShortDateLabel(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  const month = MONTH_TITLE[monthIdx] ?? match[2];
  return `${day} ${month}`;
}

function mergeRowsByMinute(existing: RawCsvRow[], incoming: RawCsvRow[]): RawCsvRow[] {
  const byMinute = new Map<number, RawCsvRow>();
  for (const row of existing) {
    byMinute.set(Math.floor(row.timestampMs / 60000), row);
  }
  for (const row of incoming) {
    byMinute.set(Math.floor(row.timestampMs / 60000), row);
  }
  return Array.from(byMinute.values()).sort((a, b) => a.timestampMs - b.timestampMs);
}

interface SharedBucket {
  bucketIso: string;
  label: string;
  bucketStartMs: number;
}

export class RealityTwinCsvDataSource implements PedestrianDataSource {
  private _label = 'REALITY TWIN CSV REPLAY';
  readonly isSimulated = false;

  get label(): string {
    return this._label;
  }

  private readonly dataDir: string;
  private pedestrianSeries: ParsedPedestrianSeries[] = [];
  private tempSeries: ParsedWeatherSeries | null = null;
  private windSeries: ParsedWeatherSeries | null = null;
  private loadedSensors: LoadedSensorSummary[] = [];
  private bucketsByDate = new Map<string, SharedBucket[]>();
  private defaultSlotByDate = new Map<string, number>();
  private availableDates: AvailableDateOption[] = [];
  private defaultDate = '';

  constructor(dataDir: string = DEFAULT_DATA_DIR) {
    this.dataDir = dataDir;
    this.reload();
  }

  hasPedestrianData(): boolean {
    return this.pedestrianSeries.length > 0 && this.getBucketsForDate().length >= 2;
  }

  private resolveDate(date?: string): string {
    if (date && this.bucketsByDate.has(date)) return date;
    return this.defaultDate;
  }

  private getBucketsForDate(date?: string): SharedBucket[] {
    const resolved = this.resolveDate(date);
    return this.bucketsByDate.get(resolved) ?? [];
  }

  getAvailableDates(): AvailableDateOption[] {
    return this.availableDates;
  }

  getDefaultDate(): string {
    return this.defaultDate;
  }

  getLabelForDate(date?: string): string {
    const resolved = this.resolveDate(date);
    return resolved
      ? `REALITY TWIN CSV REPLAY · ${formatDateBadge(resolved)}`
      : 'REALITY TWIN CSV REPLAY';
  }

  reload(): void {
    this.pedestrianSeries = [];
    this.tempSeries = null;
    this.windSeries = null;
    this.loadedSensors = [];
    this.bucketsByDate = new Map();
    this.defaultSlotByDate = new Map();
    this.availableDates = [];
    this.defaultDate = '';

    if (!fs.existsSync(this.dataDir)) return;

    const csvFiles = fs
      .readdirSync(this.dataDir)
      .filter((name) => name.toLowerCase().endsWith('.csv'))
      .sort();

    let unknownCount = 0;
    const mergedBySensor = new Map<string, { definition: SensorDefinition; rows: RawCsvRow[] }>();

    for (const fileName of csvFiles) {
      const fullPath = path.join(this.dataDir, fileName);
      const rows = parseCsvFile(fullPath);
      if (!rows.length) continue;

      const sensorId = rows[0].sensorId;
      const unitHint = rows.find((r) => r.unit)?.unit ?? '';
      const existingSensor = mergedBySensor.get(sensorId);
      const { definition, registered } = existingSensor
        ? { definition: existingSensor.definition, registered: true }
        : lookupSensor(sensorId, unitHint, unknownCount);
      if (!existingSensor && !registered) unknownCount += 1;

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

      if (existingSensor) {
        existingSensor.rows = mergeRowsByMinute(existingSensor.rows, rows);
      } else {
        mergedBySensor.set(sensorId, { definition, rows });
      }
    }

    for (const { definition, rows } of mergedBySensor.values()) {
      if (definition.kind === 'pedestrian') {
        this.pedestrianSeries.push({ definition, buckets: buildBuckets(rows) });
      } else if (definition.kind === 'weather_temp' && !this.tempSeries) {
        this.tempSeries = { definition, rows };
      } else if (definition.kind === 'weather_wind' && !this.windSeries) {
        this.windSeries = { definition, rows };
      }
    }

    if (!this.pedestrianSeries.length) return;

    // Group complete shared 15-min buckets by Tampere local date (YYYY-MM-DD)
    const firstSeries = this.pedestrianSeries[0];
    const byDate = new Map<string, SharedBucket[]>();

    for (const [bucketIso, entry] of firstSeries.buckets) {
      const allPresent = this.pedestrianSeries.every((series) => {
        const b = series.buckets.get(bucketIso);
        return b !== undefined && b.sampleCount >= 10;
      });
      if (!allPresent) continue;
      const dateKey = bucketIso.slice(0, 10);
      const list = byDate.get(dateKey) ?? [];
      list.push({
        bucketIso,
        label: entry.label,
        bucketStartMs: entry.bucketStartMs,
      });
      byDate.set(dateKey, list);
    }

    // Keep full days (>= MIN_SLOTS_FOR_DAY); fallback to all non-empty dates if dataset is very short
    const qualifiedDates = Array.from(byDate.entries())
      .filter(([, list]) => list.length >= MIN_SLOTS_FOR_DAY)
      .sort(([a], [b]) => a.localeCompare(b));
    const finalDates =
      qualifiedDates.length > 0
        ? qualifiedDates
        : Array.from(byDate.entries()).sort(([a], [b]) => a.localeCompare(b));

    for (const [dateKey, list] of finalDates) {
      list.sort((a, b) => a.bucketStartMs - b.bucketStartMs);
      this.bucketsByDate.set(dateKey, list);
      this.defaultSlotByDate.set(dateKey, this.pickDefaultSlotIndex(list));
      this.availableDates.push({
        date: dateKey,
        label: formatShortDateLabel(dateKey),
        slotCount: list.length,
      });
    }

    // Default to the latest available day
    this.defaultDate = this.availableDates.at(-1)?.date ?? '';
    this._label = this.getLabelForDate(this.defaultDate);
  }

  /**
   * Dynamically pick the busiest market-hours (11:00–19:00) slot that exhibits a >=20% step surge
   * (with at least 15 people) so each day opens on its strongest real operational moment.
   */
  private pickDefaultSlotIndex(shared: SharedBucket[]): number {
    let bestSurgeIdx = -1;
    let bestSurgeTotal = -1;
    let busiestMarketIdx = -1;
    let busiestMarketTotal = -1;

    for (let i = WINDOW_SIZE - 1; i < shared.length; i += 1) {
      const hour = Number(shared[i].label.slice(0, 2));
      if (hour < 11 || hour > 19) continue;

      let total = 0;
      let hasSurge = false;
      for (const series of this.pedestrianSeries) {
        const curr = Math.round(series.buckets.get(shared[i].bucketIso)?.sum ?? 0);
        const prev = Math.round(series.buckets.get(shared[i - 1].bucketIso)?.sum ?? 0);
        total += curr;
        if (prev > 0 && curr >= 15 && ((curr - prev) / prev) * 100 >= 20) {
          hasSurge = true;
        }
      }

      if (total > busiestMarketTotal) {
        busiestMarketTotal = total;
        busiestMarketIdx = i;
      }
      if (hasSurge && total > bestSurgeTotal) {
        bestSurgeTotal = total;
        bestSurgeIdx = i;
      }
    }

    return bestSurgeIdx >= 0
      ? bestSurgeIdx
      : busiestMarketIdx >= 0
        ? busiestMarketIdx
        : Math.max(0, shared.length - 1);
  }

  private resolveEndIndex(options?: { at?: string; index?: number; date?: string }): { date: string; buckets: SharedBucket[]; endIdx: number } {
    const date = this.resolveDate(options?.date);
    const buckets = this.bucketsByDate.get(date) ?? [];
    if (!buckets.length) return { date, buckets, endIdx: 0 };
    if (options?.index !== undefined && Number.isInteger(options.index)) {
      return { date, buckets, endIdx: Math.min(Math.max(options.index, 0), buckets.length - 1) };
    }
    if (options?.at) {
      const idx = buckets.findIndex(
        (b) => b.label === options.at || b.bucketIso === options.at,
      );
      if (idx !== -1) return { date, buckets, endIdx: idx };
    }
    return { date, buckets, endIdx: this.defaultSlotByDate.get(date) ?? Math.max(0, buckets.length - 1) };
  }

  getAvailableTimestamps(date?: string): string[] {
    return this.getBucketsForDate(date).map((b) => b.label);
  }

  getAvailableBuckets(date?: string): { index: number; label: string; bucketIso: string; bucketStartMs: number }[] {
    return this.getBucketsForDate(date).map((b, index) => ({ index, ...b }));
  }

  getDefaultTimestamp(date?: string): string {
    const resolved = this.resolveDate(date);
    const buckets = this.bucketsByDate.get(resolved) ?? [];
    const idx = this.defaultSlotByDate.get(resolved) ?? 0;
    return buckets[idx]?.label ?? '';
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

  getFullDaySeries(date?: string): FullDaySeriesResponse {
    const selectedDate = this.resolveDate(date);
    const buckets = this.bucketsByDate.get(selectedDate) ?? [];

    const slots = buckets.map((b, index) => ({
      index,
      timestamp: b.label,
      bucketIso: b.bucketIso,
    }));

    const areas = this.pedestrianSeries.map((series) => ({
      id: series.definition.areaId,
      name: series.definition.areaName,
      mapSlot: series.definition.mapSlot,
      counts: buckets.map((bucket) => {
        const entry = series.buckets.get(bucket.bucketIso);
        if (!entry || entry.sampleCount < 5) return null;
        return Math.round(entry.sum);
      }),
    }));

    return {
      sourceLabel: this.getLabelForDate(selectedDate),
      selectedDate,
      availableDates: this.availableDates,
      slots,
      areas,
    };
  }

  getReadings(options?: { at?: string; index?: number; date?: string }): PedestrianReading[] {
    const { buckets, endIdx } = this.resolveEndIndex(options);
    if (!buckets.length) return [];
    const startIdx = Math.max(0, endIdx - (WINDOW_SIZE - 1));
    const windowBuckets = buckets.slice(startIdx, endIdx + 1);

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

  getWeather(options?: { at?: string; index?: number; date?: string }): WeatherSnapshot | null {
    const { buckets, endIdx } = this.resolveEndIndex(options);
    if (!buckets.length) return null;
    const bucket = buckets[endIdx];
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
