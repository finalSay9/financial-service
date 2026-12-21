const BASE: string = import.meta.env.VITE_API_URL ?? '/api';

export class ApiError extends Error {
  constructor(public status: number, message: string, public code?: string) {
    super(message);
  }
}

export const errText = (e: unknown) => (e instanceof ApiError ? e.message : 'Cannot reach the server.');

async function parse<T>(res: Response): Promise<T> {
  const text = await res.text();
  let body: { message?: string | string[]; code?: string } | null = null;
  try { body = text ? JSON.parse(text) : null; } catch { /* non-JSON body */ }
  if (res.ok) return body as T;
  const message = Array.isArray(body?.message)
    ? body.message.join('. ')
    : body?.message ?? res.statusText ?? 'Request failed';
  throw new ApiError(res.status, message, body?.code);
}

interface Options {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** Send the access token (default true). */
  auth?: boolean;
  /** On 401, try a token refresh and retry once (default true). */
  refreshOn401?: boolean;
}

/**
 * Staff and borrowers are separate sessions with separate tokens, so each gets
 * its own client. Access token: memory only. Refresh token: localStorage
 * (readable by injected scripts; an httpOnly cookie is the stronger option later).
 */
function createClient(cfg: { storageKey: string; refreshPath: string }) {
  let accessToken: string | null = null;
  let onSessionExpired: (() => void) | null = null;

  const tokenStore = {
    get access() { return accessToken; },
    get refresh() { return localStorage.getItem(cfg.storageKey); },
    set(access: string, refresh: string) {
      accessToken = access;
      localStorage.setItem(cfg.storageKey, refresh);
    },
    clear() {
      accessToken = null;
      localStorage.removeItem(cfg.storageKey);
    },
  };

  // Single-flight: refresh tokens are single-use, so parallel refreshes (or React
  // StrictMode's double effect) must share ONE call or the server sees "theft".
  let refreshing: Promise<boolean> | null = null;

  function refreshSession(): Promise<boolean> {
    if (refreshing) return refreshing;
    const token = tokenStore.refresh;
    if (!token) return Promise.resolve(false);

    refreshing = fetch(`${BASE}${cfg.refreshPath}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: token }),
    })
      .then(async (res) => {
        if (!res.ok) return false;
        const data = await res.json();
        tokenStore.set(data.accessToken, data.refreshToken);
        return true;
      })
      .catch(() => false)
      .finally(() => { refreshing = null; });

    return refreshing;
  }

  async function raw(path: string, opts: Options = {}): Promise<Response> {
    const { method = 'GET', body, auth = true, refreshOn401 = true } = opts;

    const send = () =>
      fetch(`${BASE}${path}`, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(auth && accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });

    let res = await send();

    if (res.status === 401 && auth && refreshOn401) {
      if (await refreshSession()) {
        res = await send();
      } else {
        tokenStore.clear();
        onSessionExpired?.();
      }
    }
    return res;
  }

  async function api<T>(path: string, opts: Options = {}): Promise<T> {
    return parse<T>(await raw(path, opts));
  }

  /** Downloads a file. A plain link can't carry the Authorization header, so we fetch it ourselves. */
  async function download(path: string): Promise<Blob> {
    const res = await raw(path);
    if (!res.ok) await parse(res); // throws a readable ApiError
    return res.blob();
  }

  return {
    api,
    download,
    tokenStore,
    refreshSession,
    setSessionExpiredHandler(fn: (() => void) | null) { onSessionExpired = fn; },
  };
}

export const staffClient = createClient({ storageKey: 'reloan.staff.refreshToken', refreshPath: '/auth/staff/refresh' });
export const borrowerClient = createClient({ storageKey: 'reloan.borrower.refreshToken', refreshPath: '/auth/borrower/refresh' });

// Existing staff code keeps importing these names unchanged.
export const { api, tokenStore, refreshSession, setSessionExpiredHandler } = staffClient;
