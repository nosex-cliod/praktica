import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { useAuth } from '../store/auth.js';

export function RoomsPage() {
  const token = useAuth((s) => s.token);
  const [rooms, setRooms] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [capacity, setCapacity] = useState('');
  const [floor, setFloor] = useState('');

  useEffect(() => {
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (capacity !== '') params.set('capacity', capacity);
    if (floor !== '') params.set('floor', floor);
    const qs = params.toString();
    setLoading(true);
    setError('');
    api(`/api/rooms${qs ? `?${qs}` : ''}`, { token })
      .then(setRooms)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [token, q, capacity, floor]);

  function reset() {
    setQ(''); setCapacity(''); setFloor('');
  }

  return (
    <section>
      <h1>Аудитории и переговорные</h1>
      <form className="filters" onSubmit={(e) => e.preventDefault()}>
        <label>
          Поиск
          <input type="search" placeholder="название или описание…" value={q}
            onChange={(e) => setQ(e.target.value)} />
        </label>
        <label>
          Мест не меньше
          <input type="number" min="0" placeholder="любое" value={capacity}
            onChange={(e) => setCapacity(e.target.value)} />
        </label>
        <label>
          Этаж
          <input type="number" min="0" placeholder="любой" value={floor}
            onChange={(e) => setFloor(e.target.value)} />
        </label>
        <button type="button" className="btn btn--ghost" onClick={reset}>Сбросить</button>
      </form>

      {error && <p role="alert" className="alert alert--error">{error}</p>}
      {loading && <p className="status">Загружаем комнаты…</p>}
      {!loading && !error && rooms.length === 0 && (
        <p className="status">Ничего не нашлось. Попробуйте ослабить фильтры.</p>
      )}

      <ul className="rooms">
        {rooms.map((room) => (
          <li key={room.id} className="rooms__item card">
            {room.photoUrl && (
              <img className="rooms__photo" src={room.photoUrl} alt={room.name} />
            )}
            <div className="card__body">
              <Link className="card__title" to={`/rooms/${room.id}`}>{room.name}</Link>
              <p className="card__meta">Этаж {room.floor} · мест {room.capacity}</p>
              {room.description && <p className="card__desc">{room.description}</p>}
              <Link className="btn card__btn" to={`/rooms/${room.id}`}>Смотреть слоты</Link>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
