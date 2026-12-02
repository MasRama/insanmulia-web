-- The documents the form asked for when the family sent it, as a JSON list of
-- {kind, required}: the committee chooses what each school asks for, and a
-- free wave asks for no transfer proof, so a registration keeps what applied
-- to it. NULL for registrations made before that choice existed.
ALTER TABLE ppdb_applications ADD COLUMN requested TEXT;
