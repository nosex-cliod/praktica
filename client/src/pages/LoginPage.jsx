import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../store/auth.js';

export function LoginPage() {
  const [email, setEmail] = useState('user@ithub.local');
  const [password, setPassword] = useState('user123');
  const [error, setError] = useState('');
  const login = useAuth((s) => s.login);
  const token = useAuth((s) => s.token);
  const navigate = useNavigate();

  if (token) return <Navigate to="/" replace />;

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      setError(err.message || 'Ошибка входа');
    }
  }

  return (
    <main className="login">
      <h1 className="login__title">ITBook</h1>
      <form className="login__form" onSubmit={onSubmit}>
        <label>
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label>
          Пароль
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
        {error && <p className="login__error" role="alert">{error}</p>}
        <button type="submit">Войти</button>
      </form>
      <p className="login__hint">
        Демо-учётки: admin@ithub.local / admin123 | user@ithub.local / user123
      </p>
    </main>
  );
}