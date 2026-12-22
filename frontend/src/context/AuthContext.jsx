import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import authApi from '../api/authApi.js';
import { TOKEN_KEY, USER_KEY, registerUnauthorizedHandler } from '../api/client.js';

const AuthContext = createContext(null);

function readStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readStoredUser);
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [loading, setLoading] = useState(Boolean(localStorage.getItem(TOKEN_KEY)));

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
  }, []);

  const persistSession = useCallback((nextToken, nextUser) => {
    if (nextToken) {
      localStorage.setItem(TOKEN_KEY, nextToken);
      setToken(nextToken);
    }
    if (nextUser) {
      localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
      setUser(nextUser);
    }
  }, []);

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      clearSession();
      if (window.location.pathname !== '/login') {
        window.location.assign('/login');
      }
    });
  }, [clearSession]);

  useEffect(() => {
    let active = true;
    const verify = async () => {
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const me = await authApi.getMe();
        if (active) {
          persistSession(token, me);
        }
      } catch {
        if (active) {
          clearSession();
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };
    verify();
    return () => {
      active = false;
    };
  }, [token, persistSession, clearSession]);

  const login = useCallback(
    async (credentials) => {
      const data = await authApi.login(credentials);
      const nextToken = data.access_token || data.token;
      if (nextToken) {
        localStorage.setItem(TOKEN_KEY, nextToken);
        setToken(nextToken);
      }
      const resolvedUser = data.user || (nextToken ? await authApi.getMe() : null);
      if (resolvedUser) {
        persistSession(nextToken, resolvedUser);
      }
      return resolvedUser;
    },
    [persistSession],
  );

  const register = useCallback(
    async (payload) => {
      const data = await authApi.register(payload);
      const nextToken = data.access_token || data.token;
      if (nextToken) {
        localStorage.setItem(TOKEN_KEY, nextToken);
        setToken(nextToken);
        const resolvedUser = data.user || (await authApi.getMe());
        persistSession(nextToken, resolvedUser);
        return resolvedUser;
      }
      return data;
    },
    [persistSession],
  );

  const logout = useCallback(() => {
    clearSession();
  }, [clearSession]);

  const refreshUser = useCallback(async () => {
    const me = await authApi.getMe();
    persistSession(token, me);
    return me;
  }, [token, persistSession]);

  const role = String(user?.role || '').toLowerCase();
  const isAdmin = role === 'admin';
  const isStaff = role === 'staff' || role === 'receptionist';
  const isGuest = role === 'guest';

  const value = useMemo(
    () => ({
      user,
      token,
      role,
      loading,
      isAuthenticated: Boolean(token && user),
      isAdmin,
      isStaff,
      isGuest,
      login,
      register,
      logout,
      refreshUser,
      setUser: (updated) => persistSession(token, updated),
    }),
    [user, token, role, loading, isAdmin, isStaff, isGuest, login, register, logout, refreshUser, persistSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}

export default AuthContext;
