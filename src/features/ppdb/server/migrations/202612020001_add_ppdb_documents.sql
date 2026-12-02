-- The documents sent with a registration (KK, akta, transfer proof, ...), as a
-- JSON list of {kind, type, size}. The files themselves live in private
-- storage under ppdb/<id>/; registrations made before uploads have none.
ALTER TABLE ppdb_applications ADD COLUMN documents TEXT NOT NULL DEFAULT '[]';
