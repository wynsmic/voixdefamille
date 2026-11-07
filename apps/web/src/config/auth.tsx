import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { axiosAuth } from './axios';
import { getAccessToken, logoutSession, onSignedOutElsewhere } from './session';
import { TEST_TOKEN } from './test-token';

export interface AuthUser {
  id: string;
  firstname: string;
  lastname: string;
  email: string | null;
}

interface AuthState {
  isLoading: boolean;
  isAuthenticated: boolean;
  user: AuthUser | null;
  /** Re-reads the session (after the magic-link callback stored one). */
  reload: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export const useAuth = (): AuthState => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isLoading, setIsLoading] = useState(true);
  const [user, setUser] = useState<AuthUser | null>(null);

  const reload = useCallback(async () => {
    setIsLoading(true);
    try {
      if (TEST_TOKEN) {
        // Test-issuer users are created on first use.
        await axiosAuth.post('/auth/sync', { firstname: 'Local', lastname: 'Dev' });
      } else if (!(await getAccessToken().catch(() => null))) {
        setUser(null);
        return;
      }
      const { data } = await axiosAuth.get<AuthUser>('/auth/me');
      setUser(data);
    } catch {
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    await logoutSession();
    setUser(null);
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  useEffect(() => onSignedOutElsewhere(() => setUser(null)), []);

  const value = useMemo(
    () => ({ isLoading, isAuthenticated: user !== null, user, reload, logout }),
    [isLoading, user, reload, logout],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
