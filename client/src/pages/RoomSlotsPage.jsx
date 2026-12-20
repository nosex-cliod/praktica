import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { useAuth } from '../store/auth.js';

const todayStr = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

export function RoomSlotsPage() {
  const { id } = useParams();
  const token = useAuth((s) => s.token);
  const [date, setDate] = useState(todayStr());
  const [slots, setSlots] = useState([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [purpose, setPurpose] = useState('');
  const [bookingSlot, setBookingSlot] = useState(null);

  const load = useCallback(() => {
    setError('');
    setLoading(true);
    api(`/api/rooms/${id}/slots?date=${date}`, { token })
      .then(setSlots)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [id, date, token]);

  useEffect(() => { load(); }, [load]);

  async function book(slot) {
    setMessage('');
    setError('');
    setBookingSlot(slot);
    try {
      const body = { roomId: Number(id), date, slot };
      if (purpose.trim()) body.purpose = purpose.trim();
      await api('/api/bookings', { method: 'POST', token, body });
      setMessage(`Слот ${slot}:00 забронирован`);
      load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBookingSlot(null);
    }
  }

  return (
    <section>
      <h1>Слоты комнаты</h1>
      <div className="filters">
        <label>
          Дата
          <input type="date" value={date} min={todayStr()} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label>
          Цель бронирования
          <input type="text" maxLength={200} placeholder="необязательно" value={purpose}
            onChange={(e) => setPurpose(e.target.value)} />
        </label>
      </div>

      {error && <p role="alert" className="alert alert--error">{error}</p>}
      {message && <p role="status" className="alert alert--ok">{message}</p>}
      {loading && <p className="status">Загружаем сетку слотов…</p>}

      {!loading && (
        <div className="slots-grid">
          {slots.map((s) => (
            <div
              key={s.slot}
              className={`slot slot--${s.status}${s.isMine ? ' slot--mine' : ''}`}
            >
              <div className="slot__time">{s.label}</div>
              <div className="slot__state">
                {s.status === 'busy' ? (s.isMine ? 'занят (моя бронь)' : 'занят') : 'свободен'}
              </div>
              <button
                className="btn"
                disabled={s.status !== 'free' || bookingSlot === s.slot}
                onClick={() => book(s.slot)}
              >
                {bookingSlot === s.slot ? 'Бронируем…' : 'Забронировать'}
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
