import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../store/auth.js';

// Клиентский аналог серверного requireRole (сервер — источник истины):
// роль не совпала -> на главную, а не на админ-страницу с ошибками 403.
export function RequireRole({ role }) {
  const user = useAuth((s) => s.user);
  if (user?.role !== role) return <Navigate to="/" replace />;
  return <Outlet />;
}
