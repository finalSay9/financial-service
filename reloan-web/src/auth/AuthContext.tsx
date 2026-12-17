import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, refreshSession, setSessionExpiredHandler, tokenStore } from '../lib/api';
import type { LoginResponse, SessionStaff, Staff } from '../types';

type Status = 'loading' | 'authed' | 'anon';

interface AuthValue {
  status: Status;
  staff: SessionStaff | null;
  mustChangePassword: boolean;
  /** Resolves to true when the user must change their temporary password. */
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [staff, setStaff] = useState<SessionStaff | null>(null);
  const [mustChangePassword, setMust] = useState(false);

  const setAnon = useCallback(() => {
    setStaff(null);
    setMust(false);
    setStatus('anon');
  }, []);

  // Restore the session on page load: the access token isn't persisted, so
  // exchange the stored refresh token for a new one, then load the profile.
  useEffect(() => {
    setSessionExpiredHandler(setAnon);
    let cancelled = false;

    (async () => {
      if (!tokenStore.refresh || !(await refreshSession())) {
        tokenStore.clear();
        if (!cancelled) setAnon();
        return;
      }
      try {
        const me = await api<Staff>('/staff/me');
        if (cancelled) return;
        setStaff({ id: me.id, name: me.name, email: me.email, role: me.role });
        setMust(me.mustChangePassword);
        setStatus('authed');
      } catch {
        tokenStore.clear();
        if (!cancelled) setAnon();
      }
    })();

    return () => {
      cancelled = true;
      setSessionExpiredHandler(null);
    };
  }, [setAnon]);

  const login = useCallback(async (email: string, password: string) => {
    const data = await api<LoginResponse>('/auth/staff/login', {
      method: 'POST',
      body: { email, password },
      auth: false,
    });
    tokenStore.set(data.accessToken, data.refreshToken);
    setStaff(data.staff);
    setMust(data.mustChangePassword);
    setStatus('authed');
    return data.mustChangePassword;
  }, []);

  const logout = useCallback(async () => {
    const refreshToken = tokenStore.refresh;
    try {
      if (refreshToken) await api('/auth/staff/logout', { method: 'POST', body: { refreshToken }, auth: false });
    } catch { /* signing out locally is enough */ }
    tokenStore.clear();
    setAnon();
  }, [setAnon]);

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    await api('/staff/me/change-password', {
      method: 'POST',
      body: { currentPassword, newPassword },
      refreshOn401: false, // a 401 here means "wrong current password", not "expired token"
    });
    // The server revokes every session on a password change, so sign in again.
    tokenStore.clear();
    setAnon();
  }, [setAnon]);

  const value = useMemo(
    () => ({ status, staff, mustChangePassword, login, logout, changePassword }),
    [status, staff, mustChangePassword, login, logout, changePassword],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
