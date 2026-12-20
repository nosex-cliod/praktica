import { create } from 'zustand';
import { api } from '../api/client.js';

// Сессия живёт в Zustand + дублируется в localStorage (переживает F5).
// Пишет сюда ТОЛЬКО этот модуль; страницы читают через useAuth.
const TOKEN_KEY = 'itbook_token';
const USER_KEY = 'itbook_user';

function readSession() {
  try {
    return {
      token: localStorage.getItem(TOKEN_KEY),
      user: JSON.parse(localStorage.getItem(USER_KEY) || 'null'),
    };
  } catch {
    return { token: null, user: null };
  }
}

export const useAuth = create((set) => ({
  ...readSession(),

  async login(email, password) {
    const data = await api('/api/auth/login', { method: 'POST', body: { email, password } });
    localStorage.setItem(TOKEN_KEY, data.token);
    localStorage.setItem(USER_KEY, JSON.stringify(data.user));
    set({ token: data.token, user: data.user });
    return data.user;
  },

  logout() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    set({ token: null, user: null });
  },
}));