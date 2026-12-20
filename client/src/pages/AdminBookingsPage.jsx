import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client.js';
import { useAuth } from '../store/auth.js';

export function AdminBookingsPage() {
  const token = useAuth((s) => s.token);
  const [date, setDate] = useState('');
  const [roomId, setRoomId] = useState('');
  const [bookings, setBookings] = useState([]);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    const params = new URLSearchParams();
    if (date) params.set('date', date);
    if (roomId) params.set('roomId', roomId);
    const qs = params.toString();
    api(`/api/bookings${qs ? `?${qs}` : ''}`, { token })
      .then(setBookings)
      .catch((e) => setError(e.message));
  }, [token, date, roomId]);

  useEffect(() => { load(); }, [load]);

  async function cancel(id) {
    setError('');
    try {
      await api(`/api/bookings/${id}/cancel`, { method: 'POST', token });
      load();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <section>
      <h1>Админ: все брони</h1>
      <label>Дата <input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
      <label>Комната id <input type="number" min="1" value={roomId}
        onChange={(e) => setRoomId(e.target.value)} /></label>
      {error && <p role="alert">{error}</p>}
      <table className="admin-bookings">
        <thead>
          <tr><th>Дата</th><th>Слот</th><th>Комната</th><th>Пользователь</th><th>Статус</th><th></th></tr>
        </thead>
        <tbody>
          {bookings.map((b) => (
            <tr key={b.id}>
              <td>{b.date}</td>
              <td>{b.slot}:00</td>
              <td>{b.roomName}</td>
              <td>{b.userName}</td>
              <td>{b.status}</td>
              <td>{b.status === 'active' && <button onClick={() => cancel(b.id)}>Отменить</button>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}