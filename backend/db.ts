import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import type { AlertSeverity, OperationalAlert } from './rules.js';

export interface StoredIncident extends OperationalAlert {
  acknowledgedAt: string | null;
  resolvedAt: string | null;
  resolutionNote: string | null;
  createdAt: string;
}

function csvCell(value: unknown): string {
  const s = value === null || value === undefined ? '' : String(value);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const DEFAULT_DB_PATH = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  'data/torikoe-incidents.sqlite',
);

function nowLocalHHMM(): string {
  const d = new Date();
  const h = String(d.getHours()).padStart(2, '0');
  const m = String(d.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export class IncidentStore {
  private readonly dbPath: string;
  private db!: DatabaseSync;

  constructor(dbPath: string = DEFAULT_DB_PATH) {
    this.dbPath = dbPath;
    this.openAndMigrate();
  }

  private openAndMigrate(): void {
    fs.mkdirSync(path.dirname(this.dbPath), { recursive: true });
    this.db = new DatabaseSync(this.dbPath);
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS incidents (
        id TEXT PRIMARY KEY,
        area_id TEXT NOT NULL,
        area_name TEXT NOT NULL,
        severity TEXT NOT NULL,
        title TEXT NOT NULL,
        recommendation TEXT NOT NULL,
        latest_count INTEGER NOT NULL,
        previous_count INTEGER NOT NULL,
        change_percent INTEGER NOT NULL,
        detected_at TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'open',
        acknowledged_at TEXT,
        resolved_at TEXT,
        resolution_note TEXT,
        created_at TEXT NOT NULL
      );
    `);

    // Safe forward migration for existing SQLite databases created before resolution_note existed
    const cols = this.db.prepare(`PRAGMA table_info(incidents)`).all() as Array<{ name?: string }>;
    if (!cols.some((c) => c.name === 'resolution_note')) {
      this.db.exec(`ALTER TABLE incidents ADD COLUMN resolution_note TEXT`);
    }
  }

  private withRecovery<T>(fn: () => T): T {
    try {
      return fn();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/readonly|moved|no such table|disk I\/O/i.test(msg)) {
        try {
          this.db.close();
        } catch {
          /* ignore */
        }
        this.openAndMigrate();
        return fn();
      }
      throw err;
    }
  }

  /**
   * Persist a newly detected alert if not already recorded.
   * Never overwrites existing staff status (acknowledged / resolved).
   */
  upsertDetected(alert: OperationalAlert): void {
    this.withRecovery(() => {
      const stmt = this.db.prepare(`
        INSERT INTO incidents (
          id, area_id, area_name, severity, title, recommendation,
          latest_count, previous_count, change_percent, detected_at,
          status, acknowledged_at, resolved_at, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', NULL, NULL, ?)
        ON CONFLICT(id) DO UPDATE SET
          severity = excluded.severity,
          title = excluded.title,
          recommendation = excluded.recommendation,
          latest_count = excluded.latest_count,
          previous_count = excluded.previous_count,
          change_percent = excluded.change_percent
      `);
      stmt.run(
        alert.id,
        alert.areaId,
        alert.areaName,
        alert.severity,
        alert.title,
        alert.recommendation,
        alert.latestCount,
        alert.previousCount,
        alert.changePercent,
        alert.timestamp,
        new Date().toISOString(),
      );
    });
  }

  listAll(): StoredIncident[] {
    const rows = this.db
      .prepare(`
        SELECT
          id, area_id, area_name, severity, title, recommendation,
          latest_count, previous_count, change_percent, detected_at,
          status, acknowledged_at, resolved_at, resolution_note, created_at
        FROM incidents
        ORDER BY
          CASE status WHEN 'open' THEN 0 WHEN 'acknowledged' THEN 1 ELSE 2 END ASC,
          detected_at DESC,
          created_at DESC
      `)
      .all() as Array<Record<string, unknown>>;

    return rows.map((r) => {
      const status = String(r.status);
      return {
        id: String(r.id),
        areaId: String(r.area_id),
        areaName: String(r.area_name),
        severity: String(r.severity) as AlertSeverity,
        title: String(r.title),
        recommendation: String(r.recommendation),
        latestCount: Number(r.latest_count),
        previousCount: Number(r.previous_count),
        changePercent: Number(r.change_percent),
        timestamp: String(r.detected_at),
        acknowledged: status === 'acknowledged' || status === 'resolved',
        resolved: status === 'resolved',
        acknowledgedAt: r.acknowledged_at ? String(r.acknowledged_at) : null,
        resolvedAt: r.resolved_at ? String(r.resolved_at) : null,
        resolutionNote: r.resolution_note ? String(r.resolution_note) : null,
        createdAt: String(r.created_at),
      };
    });
  }

  /**
   * Update incident status by exact id (`areaId@HH:MM`) or fallback to most recent matching areaId.
   * Returns true if a row was updated.
   */
  updateStatus(
    idOrAreaId: string,
    action: 'acknowledge' | 'resolve' | 'reset',
    resolutionNote?: string | null,
  ): boolean {
    const existing = this.db
      .prepare(`SELECT id FROM incidents WHERE id = ? LIMIT 1`)
      .get(idOrAreaId) as { id: string } | undefined;

    const targetId =
      existing?.id ??
      (
        this.db
          .prepare(`SELECT id FROM incidents WHERE area_id = ? ORDER BY detected_at DESC, created_at DESC LIMIT 1`)
          .get(idOrAreaId) as { id: string } | undefined
      )?.id;

    if (!targetId) return false;

    const stamp = nowLocalHHMM();
    const cleanNote = resolutionNote && resolutionNote.trim() ? resolutionNote.trim().slice(0, 120) : null;
    if (action === 'acknowledge') {
      this.db
        .prepare(`UPDATE incidents SET status = 'acknowledged', acknowledged_at = COALESCE(acknowledged_at, ?) WHERE id = ?`)
        .run(stamp, targetId);
    } else if (action === 'resolve') {
      this.db
        .prepare(
          `UPDATE incidents SET status = 'resolved', acknowledged_at = COALESCE(acknowledged_at, ?), resolved_at = ?, resolution_note = ? WHERE id = ?`,
        )
        .run(stamp, stamp, cleanNote, targetId);
    } else {
      this.db
        .prepare(`UPDATE incidents SET status = 'open', acknowledged_at = NULL, resolved_at = NULL, resolution_note = NULL WHERE id = ?`)
        .run(targetId);
    }
    return true;
  }

  exportCsv(): string {
    const header = [
      'id',
      'detected_at_eet',
      'entrance',
      'severity',
      'previous_count',
      'latest_count',
      'change_percent',
      'status',
      'acknowledged_at',
      'resolved_at',
      'action_taken',
    ];
    const rows = this.listAll().map((inc) => [
      inc.id,
      inc.timestamp,
      inc.areaName,
      inc.severity,
      inc.previousCount,
      inc.latestCount,
      inc.changePercent,
      inc.resolved ? 'resolved' : inc.acknowledged ? 'acknowledged' : 'open',
      inc.acknowledgedAt ?? '',
      inc.resolvedAt ?? '',
      inc.resolutionNote ?? '',
    ]);
    return [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
  }

  clearAll(): void {
    this.withRecovery(() => {
      this.db.exec(`DELETE FROM incidents`);
    });
  }

  close(): void {
    this.db.close();
  }
}
