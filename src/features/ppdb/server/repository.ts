import { randomBytes, randomUUID } from 'node:crypto';
import { getDatabase } from '../../../shared/database';
import {
  LEVEL_LABEL,
  LEVELS,
  ppdbSettingsSchema,
  STATUSES,
  emptyPpdbSettings,
  type Application,
  type ApplicationQuery,
  type ApplicationStatus,
  type ApplicationSummary,
  type ApplicationValues,
  type DocumentRequest,
  type Level,
  type PpdbSettings,
  type PpdbSettingsRecord,
  type StoredDocument,
} from '../contract';

interface ApplicationRow {
  id: string;
  code: string;
  level: Level;
  year: number;
  sequence: number;
  group_name: string;
  name: string;
  nik: string;
  phone: string;
  data: string;
  documents: string;
  requested: string | null;
  status: ApplicationStatus;
  note: string;
  created_at: number;
  updated_at: number;
  revision: number;
}

function toApplication(row: ApplicationRow): Application {
  const values = JSON.parse(row.data) as ApplicationValues;
  const documents = JSON.parse(row.documents) as StoredDocument[];
  return {
    ...values,
    id: row.id,
    code: row.code,
    level: row.level,
    status: row.status,
    note: row.note,
    documents,
    requested: row.requested === null ? null : (JSON.parse(row.requested) as DocumentRequest[]),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    revision: row.revision,
  };
}

function toSummary(row: ApplicationRow): ApplicationSummary {
  return { id: row.id, code: row.code, level: row.level, group: row.group_name, status: row.status, name: row.name, phone: row.phone, createdAt: row.created_at };
}

export type InsertResult = { status: 'created'; application: Application } | { status: 'duplicate' };

/** Whether a child (by NIK) already has a registration for a level in a season. */
export function isRegistered(level: Level, year: number, nik: string): boolean {
  return Boolean(getDatabase().prepare('SELECT 1 FROM ppdb_applications WHERE level = ? AND year = ? AND nik = ?').get(level, year, nik));
}

/**
 * Saves a registration with the next number for its level and season, for
 * example PAUD-2026-0007. A second registration of the same NIK to the same
 * level in the same season is refused rather than numbered again. Numbers
 * only ever go up: a deleted registration's number is never handed out
 * again, so a family's receipt always points at their own child. The id is
 * chosen by the caller, who has already stored the documents under it.
 */
export function insertApplication(
  values: ApplicationValues,
  year: number,
  now: number,
  stored: { id: string; documents: StoredDocument[]; requested?: DocumentRequest[] } = { id: randomUUID(), documents: [] },
): InsertResult {
  const database = getDatabase();
  return database.transaction((): InsertResult => {
    if (isRegistered(values.level, year, values.student.nik)) return { status: 'duplicate' };
    const { next } = database
      .prepare(
        `INSERT INTO ppdb_sequences (level, year, last) VALUES (?, ?, 1)
         ON CONFLICT (level, year) DO UPDATE SET last = last + 1
         RETURNING last AS next`,
      )
      .get(values.level, year) as { next: number };
    const row: ApplicationRow = {
      id: stored.id,
      code: `${LEVEL_LABEL[values.level]}-${year}-${String(next).padStart(4, '0')}`,
      level: values.level,
      year,
      sequence: next,
      group_name: values.group,
      name: values.student.name,
      nik: values.student.nik,
      phone: values.contact.phone,
      data: JSON.stringify(values),
      documents: JSON.stringify(stored.documents),
      requested: stored.requested ? JSON.stringify(stored.requested) : null,
      status: 'baru',
      note: '',
      created_at: now,
      updated_at: now,
      revision: 1,
    };
    database
      .prepare(
        `INSERT INTO ppdb_applications (id, code, level, year, sequence, group_name, name, nik, phone, data, documents, requested, status, note, created_at, updated_at, revision)
         VALUES (@id, @code, @level, @year, @sequence, @group_name, @name, @nik, @phone, @data, @documents, @requested, @status, @note, @created_at, @updated_at, @revision)`,
      )
      .run(row);
    return { status: 'created', application: toApplication(row) };
  }).immediate();
}

const escapeLike = (value: string) => `%${value.replace(/[\\%_]/g, (match) => `\\${match}`)}%`;

function where(filter: Pick<ApplicationQuery, 'level' | 'status' | 'q'>): { sql: string; params: unknown[] } {
  const clauses: string[] = [];
  const params: unknown[] = [];
  if (filter.level) {
    clauses.push('level = ?');
    params.push(filter.level);
  }
  if (filter.status) {
    clauses.push('status = ?');
    params.push(filter.status);
  }
  if (filter.q) {
    clauses.push("(name LIKE ? ESCAPE '\\' OR nik LIKE ? ESCAPE '\\' OR code LIKE ? ESCAPE '\\' OR phone LIKE ? ESCAPE '\\')");
    const like = escapeLike(filter.q);
    params.push(like, like, like, like);
  }
  return { sql: clauses.length ? `WHERE ${clauses.join(' AND ')}` : '', params };
}

export function listApplications(query: ApplicationQuery): { items: ApplicationSummary[]; total: number } {
  const database = getDatabase();
  const { sql, params } = where(query);
  const { total } = database.prepare(`SELECT COUNT(*) AS total FROM ppdb_applications ${sql}`).get(...params) as { total: number };
  const rows = database
    .prepare(`SELECT * FROM ppdb_applications ${sql} ORDER BY created_at DESC, id LIMIT ? OFFSET ?`)
    .all(...params, query.limit, (query.page - 1) * query.limit) as ApplicationRow[];
  return { items: rows.map(toSummary), total };
}

/** Every registration matching the filter, oldest first, as an export lists them. */
export function exportApplications(filter: Pick<ApplicationQuery, 'level' | 'status' | 'q'>): Application[] {
  const { sql, params } = where(filter);
  const rows = getDatabase().prepare(`SELECT * FROM ppdb_applications ${sql} ORDER BY CASE level WHEN 'sd' THEN 0 ELSE 1 END, created_at, id`).all(...params) as ApplicationRow[];
  return rows.map(toApplication);
}

export function countApplications(): Record<Level, Record<ApplicationStatus, number>> {
  const counts = Object.fromEntries(LEVELS.map((level) => [level, Object.fromEntries(STATUSES.map((status) => [status, 0]))])) as Record<Level, Record<ApplicationStatus, number>>;
  const rows = getDatabase().prepare('SELECT level, status, COUNT(*) AS count FROM ppdb_applications GROUP BY level, status').all() as { level: Level; status: ApplicationStatus; count: number }[];
  for (const row of rows) counts[row.level][row.status] = row.count;
  return counts;
}

export function findApplication(id: string): Application | undefined {
  const row = getDatabase().prepare('SELECT * FROM ppdb_applications WHERE id = ?').get(id) as ApplicationRow | undefined;
  return row ? toApplication(row) : undefined;
}

export type ReviewResult = { status: 'saved'; application: Application } | { status: 'stale'; application: Application } | { status: 'missing' };

export function reviewApplication(id: string, change: { status: ApplicationStatus; note: string }, revision: number, now: number): ReviewResult {
  const database = getDatabase();
  return database.transaction((): ReviewResult => {
    const updated = database
      .prepare('UPDATE ppdb_applications SET status = ?, note = ?, updated_at = ?, revision = revision + 1 WHERE id = ? AND revision = ?')
      .run(change.status, change.note, now, id, revision);
    const application = findApplication(id);
    if (!application) return { status: 'missing' };
    return updated.changes === 1 ? { status: 'saved', application } : { status: 'stale', application };
  })();
}

export function deleteApplication(id: string): Application | undefined {
  const application = findApplication(id);
  if (!application) return undefined;
  getDatabase().prepare('DELETE FROM ppdb_applications WHERE id = ?').run(id);
  return application;
}

interface SettingsRow {
  data: string;
  form_key: string;
  updated_at: number;
  revision: number;
}

/** The settings row, made on first use so the form key exists before any form is opened. */
function settingsRow(): SettingsRow {
  const database = getDatabase();
  database
    .prepare('INSERT OR IGNORE INTO ppdb_settings (id, data, form_key, updated_at, revision) VALUES (1, ?, ?, ?, 0)')
    .run(JSON.stringify(emptyPpdbSettings()), randomBytes(32).toString('hex'), Date.now());
  return database.prepare('SELECT data, form_key, updated_at, revision FROM ppdb_settings WHERE id = 1').get() as SettingsRow;
}

function parseSettings(data: string): PpdbSettings {
  try {
    const parsed = ppdbSettingsSchema.safeParse(JSON.parse(data));
    return parsed.success ? parsed.data : emptyPpdbSettings();
  } catch {
    return emptyPpdbSettings();
  }
}

export function readPpdbSettings(): PpdbSettingsRecord {
  const row = settingsRow();
  return { settings: parseSettings(row.data), revision: row.revision, updatedAt: row.revision === 0 ? null : row.updated_at };
}

export function formKey(): string {
  return settingsRow().form_key;
}

export function savePpdbSettings(settings: PpdbSettings, revision: number, actorId: string, now: number): { status: 'saved' | 'stale'; record: PpdbSettingsRecord } {
  settingsRow();
  const updated = getDatabase()
    .prepare('UPDATE ppdb_settings SET data = ?, updated_by = ?, updated_at = ?, revision = revision + 1 WHERE id = 1 AND revision = ?')
    .run(JSON.stringify(settings), actorId, now, revision);
  return { status: updated.changes === 1 ? 'saved' : 'stale', record: readPpdbSettings() };
}
