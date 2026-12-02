CREATE TABLE ppdb_applications (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  level TEXT NOT NULL CHECK (level IN ('sd', 'paud')),
  -- The first year of the season the committee set ("2026/2027" counts as
  -- 2026), or the calendar year when no season is set: codes and duplicate
  -- checks count per season.
  year INTEGER NOT NULL,
  sequence INTEGER NOT NULL,
  group_name TEXT NOT NULL,
  name TEXT NOT NULL,
  nik TEXT NOT NULL,
  phone TEXT NOT NULL,
  -- Every field the form sent, as JSON, so a new form field needs no migration.
  data TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'baru' CHECK (status IN ('baru', 'diverifikasi', 'diterima', 'ditolak')),
  note TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1
);

CREATE UNIQUE INDEX ppdb_applications_code_idx ON ppdb_applications (code);
CREATE UNIQUE INDEX ppdb_applications_sequence_idx ON ppdb_applications (level, year, sequence);
CREATE UNIQUE INDEX ppdb_applications_nik_idx ON ppdb_applications (level, year, nik);
CREATE INDEX ppdb_applications_list_idx ON ppdb_applications (level, status, created_at DESC);

-- The last number handed out per level and season. Numbers only go up, so a
-- deleted registration's number is never given to another child.
CREATE TABLE ppdb_sequences (
  level TEXT NOT NULL CHECK (level IN ('sd', 'paud')),
  year INTEGER NOT NULL,
  last INTEGER NOT NULL,
  PRIMARY KEY (level, year)
);

CREATE TABLE ppdb_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  data TEXT NOT NULL,
  -- Signs the time a form was opened; made once, never leaves the server.
  form_key TEXT NOT NULL,
  updated_by TEXT,
  updated_at INTEGER NOT NULL,
  revision INTEGER NOT NULL DEFAULT 0
);
