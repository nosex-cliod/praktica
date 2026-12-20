CREATE TABLE IF NOT EXISTS rooms (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  capacity INT NOT NULL CHECK (capacity > 0),
  floor INT NOT NULL DEFAULT 1,
  description TEXT NOT NULL DEFAULT '',
  photo_path TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);