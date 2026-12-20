CREATE TABLE IF NOT EXISTS bookings (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id),
  room_id INT NOT NULL REFERENCES rooms(id),
  booking_date DATE NOT NULL,
  slot SMALLINT NOT NULL CHECK (slot BETWEEN 8 AND 19),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'cancelled')),
  purpose TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ГЛАВНЫЙ МЕХАНИЗМ: один активный слот = одна бронь, гарантия на уровне БД.
-- Отменённые (cancelled) индекс не задевает - слот освобождается.
CREATE UNIQUE INDEX IF NOT EXISTS uq_active_slot
  ON bookings (room_id, booking_date, slot)
  WHERE status = 'active';

CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings (user_id);