import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client.js';
import { useAuth } from '../store/auth.js';

const EMPTY = { name: '', capacity: 6, floor: 1, description: '' };

export function AdminRoomsPage() {
  const token = useAuth((s) => s.token);
  const [rooms, setRooms] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(() => {
    api('/api/rooms', { token }).then(setRooms).catch((e) => setError(e.message));
  }, [token]);

  useEffect(() => { load(); }, [load]);

  async function createRoom(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      await api('/api/rooms', {
        method: 'POST',
        token,
        body: {
          ...form,
          capacity: Number(form.capacity),
          floor: Number(form.floor),
        },
      });
      setForm(EMPTY);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function removeRoom(id) {
    setError('');
    try {
      await api(`/api/rooms/${id}`, { method: 'DELETE', token });
      load();
    } catch (e) {
      setError(e.message);
    }
  }

  async function uploadPhoto(roomId, file) {
    if (!file) return;
    setError('');
    setMessage('');
    try {
      const form = new FormData();
      form.append('photo', file);
      const data = await api(`/api/rooms/${roomId}/photo`, { method: 'POST', token, form });
      setMessage(`Фото загружено: ${data.photoUrl}`);
      load();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <section>
      <h1>Админ: комнаты</h1>
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
      <form className="room-form" onSubmit={createRoom}>
        <input placeholder="Название" value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        <input placeholder="Вместимость" type="number" min="1" value={form.capacity}
          onChange={(e) => setForm({ ...form, capacity: e.target.value })} required />
        <input placeholder="Этаж" type="number" min="0" value={form.floor}
          onChange={(e) => setForm({ ...form, floor: e.target.value })} required />
        <input placeholder="Описание" value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <button type="submit">Создать</button>
      </form>
      <table className="admin-rooms">
        <thead>
          <tr><th>Название</th><th>Мест</th><th>Этаж</th><th>Фото</th><th></th></tr>
        </thead>
        <tbody>
          {rooms.map((room) => (
            <tr key={room.id}>
              <td>{room.name}</td>
              <td>{room.capacity}</td>
              <td>{room.floor}</td>
              <td>
                <input type="file" accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => uploadPhoto(room.id, e.target.files[0])} />
              </td>
              <td><button onClick={() => removeRoom(room.id)}>Удалить</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}