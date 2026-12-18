import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { borrowerClient } from '../lib/api';
import type { BorrowerLoginResponse, BorrowerProfile } from '../types';

const { api, tokenStore, refreshSession, setSessionExpiredHandler } = borrowerClient;

type Status = 'loading' | 'authed' | 'anon';

export interface RegisterInput {
  name: string; address: string; occupation: string; phone: string; email?: string; password: string;
}

interface Value {
  status: Status;
  borrower: BorrowerProfile | null;
  login: (phone: string, password: string) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => Promise<void>;
  /** Re-read the profile (e.g. after KYC status changes). */
  reload: () => Promise<void>;
  /** Drop the local session without calling the server (after a password change). */
  endSession: () => void;
}

const Ctx = createContext<Value | null>(null);

export function useBorrowerAuth(): Value {
  const v = useContext(Ctx);
  if (!v) throw new Error('useBorrowerAuth must be used inside <BorrowerAuthProvider>');
  return v;
}

export function BorrowerAuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [borrower, setBorrower] = useState<BorrowerProfile | null>(null);

  const endSession = useCallback(() => {
    tokenStore.clear();
    setBorrower(null);
    setStatus('anon');
  }, []);

  const reload = useCallback(async () => {
    const me = await api<BorrowerProfile>('/borrowers/me');
    setBorrower(me);
    setStatus('authed');
  }, []);

  useEffect(() => {
    setSessionExpiredHandler(endSession);
    let cancelled = false;
    (async () => {
      if (!tokenStore.refresh || !(await refreshSession())) {
        tokenStore.clear();
        if (!cancelled) setStatus('anon');
        return;
      }
      try {
        const me = await api<BorrowerProfile>('/borrowers/me');
        if (cancelled) return;
        setBorrower(me);
        setStatus('authed');
      } catch {
        tokenStore.clear();
        if (!cancelled) setStatus('anon');
      }
    })();
    return () => { cancelled = true; setSessionExpiredHandler(null); };
  }, [endSession]);

  const login = useCallback(async (phone: string, password: string) => {
    const data = await api<BorrowerLoginResponse>('/auth/borrower/login', { method: 'POST', body: { phone, password }, auth: false });
    tokenStore.set(data.accessToken, data.refreshToken);
    await reload();
  }, [reload]);

  const register = useCallback(async (input: RegisterInput) => {
    const data = await api<BorrowerLoginResponse>('/auth/borrower/register', { method: 'POST', body: input, auth: false });
    tokenStore.set(data.accessToken, data.refreshToken);
    await reload();
  }, [reload]);

  const logout = useCallback(async () => {
    const refreshToken = tokenStore.refresh;
    try {
      if (refreshToken) await api('/auth/borrower/logout', { method: 'POST', body: { refreshToken }, auth: false });
    } catch { /* local sign-out is enough */ }
    endSession();
  }, [endSession]);

  const value = useMemo(
    () => ({ status, borrower, login, register, logout, reload, endSession }),
    [status, borrower, login, register, logout, reload, endSession],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
