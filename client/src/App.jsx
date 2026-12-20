import { Routes, Route, Navigate } from 'react-router-dom';
import { RequireAuth } from './components/RequireAuth.jsx';
import { RequireRole } from './components/RequireRole.jsx';
import { Layout } from './components/Layout.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { RoomsPage } from './pages/RoomsPage.jsx';
import { RoomSlotsPage } from './pages/RoomSlotsPage.jsx';
import { MyBookingsPage } from './pages/MyBookingsPage.jsx';
import { AdminRoomsPage } from './pages/AdminRoomsPage.jsx';
import { AdminBookingsPage } from './pages/AdminBookingsPage.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<RequireAuth />}>
        <Route element={<Layout />}>
          <Route path="/" element={<RoomsPage />} />
          <Route path="/rooms/:id" element={<RoomSlotsPage />} />
          <Route path="/my" element={<MyBookingsPage />} />
          <Route element={<RequireRole role="admin" />}>
            <Route path="/admin/rooms" element={<AdminRoomsPage />} />
            <Route path="/admin/bookings" element={<AdminBookingsPage />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}