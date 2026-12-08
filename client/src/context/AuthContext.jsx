import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, auth } from '../lib/api';
import { closeSocket } from '../lib/socket';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [admin, setAdmin] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!auth.token) {
      setReady(true);
      return;
    }
    api
      .get('/auth/me')
      .then((res) => setAdmin(res.data.admin))
      .catch(() => (auth.token = null))
      .finally(() => setReady(true));
  }, []);

  const logout = useCallback(() => {
    auth.token = null;
    setAdmin(null);
    closeSocket();
  }, []);

  useEffect(() => {
    window.addEventListener('facetrack:logout', logout);
    return () => window.removeEventListener('facetrack:logout', logout);
  }, [logout]);

  const login = useCallback(async (identifiant, motdepasse) => {
    const res = await api.post('/auth/login', { identifiant, motdepasse });
    auth.token = res.data.token;
    setAdmin(res.data.admin);
    return res.data.admin;
  }, []);

  const value = useMemo(() => ({ admin, ready, login, logout }), [admin, ready, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
