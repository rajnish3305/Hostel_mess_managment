import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  TOKEN_STORAGE_KEY,
  authApi,
  setUnauthorizedHandler,
} from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [studentProfile, setStudentProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setUser(null);
    setStudentProfile(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!token) {
      clearSession();
      setLoading(false);
      return;
    }

    try {
      const response = await authApi.me();
      setUser(response.data.data.user);
      setStudentProfile(response.data.data.studentProfile || null);
    } catch {
      clearSession();
    } finally {
      setLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    setUnauthorizedHandler(clearSession);
    refreshUser();
  }, [clearSession, refreshUser]);

  const login = useCallback(async (email, password) => {
    const response = await authApi.login({ email, password });
    const { token, user: nextUser, studentProfile: nextProfile } = response.data.data;
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
    setUser(nextUser);
    setStudentProfile(nextProfile || null);
    return nextUser;
  }, []);

  const logout = useCallback(async () => {
    try {
      if (localStorage.getItem(TOKEN_STORAGE_KEY)) {
        await authApi.logout();
      }
    } catch {
      // Ignore network errors while clearing local session state.
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const value = useMemo(
    () => ({
      user,
      studentProfile,
      loading,
      isAuthenticated: Boolean(user),
      login,
      logout,
      refreshUser,
    }),
    [user, studentProfile, loading, login, logout, refreshUser]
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
