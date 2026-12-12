import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { STORAGE_KEY } from '../api/axiosInstance.js';

const AuthContext = createContext(null);

function read() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(read);

  // { token, role: 'therapist' | 'client', therapist? , client? }
  const login = useCallback((data) => {
    const next = { token: data.token, role: data.role, user: data.therapist || data.client };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setAuth(next);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setAuth(null);
  }, []);

  const updateUser = useCallback((user) => {
    setAuth((prev) => {
      if (!prev) return prev;
      const next = { ...prev, user: { ...prev.user, ...user } };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  useEffect(() => {
    const onExpired = () => setAuth(null);
    window.addEventListener('auth-expired', onExpired);
    return () => window.removeEventListener('auth-expired', onExpired);
  }, []);

  return (
    <AuthContext.Provider value={{ auth, user: auth && auth.user, role: auth && auth.role, login, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
