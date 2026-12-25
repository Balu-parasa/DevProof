import { createContext, useContext, useEffect, useState } from 'react';
import { authApi } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('devproof_token');
    if (!token) {
      setLoading(false);
      return;
    }

    authApi
      .me()
      .then((u) => setUser(u))
      .catch(() => {
        localStorage.removeItem('devproof_token');
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  async function login(email, password) {
    const { token } = await authApi.login(email, password);
    localStorage.setItem('devproof_token', token);
    const me = await authApi.me();
    setUser(me);
    return me;
  }

  async function register(email, password) {
    const { token } = await authApi.register(email, password);
    localStorage.setItem('devproof_token', token);
    const me = await authApi.me();
    setUser(me);
    return me;
  }

  function logout() {
    localStorage.removeItem('devproof_token');
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
