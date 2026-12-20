import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client.js';
import { useAuth } from '../store/auth.js';

export function MyBookingsPage() {
  const token = useAuth((s) => s.token);
  const [bookings, setBookings] = useState([]);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api('/api/bookings/my', { token }).then(setBookings).catch((e) => setError(e.message));
  }, [token]);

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
      <h1>Мои брони</h1>
      {error && <p role="alert">{error}</p>}
      <table className="my-bookings">
        <thead>
          <tr><th>Дата</th><th>Слот</th><th>Комната</th><th>Цель</th><th>Статус</th><th></th></tr>
        </thead>
        <tbody>
          {bookings.map((b) => (
            <tr key={b.id}>
              <td>{b.date}</td>
              <td>{b.slot}:00</td>
              <td>{b.roomName}</td>
              <td>{b.purpose}</td>
              <td>{b.status}</td>
              <td>{b.status === 'active' && <button onClick={() => cancel(b.id)}>Отменить</button>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}