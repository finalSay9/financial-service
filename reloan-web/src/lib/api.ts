const BASE: string = import.meta.env.VITE_API_URL ?? '/api';
const REFRESH_KEY = 'reloan.refreshToken';

// Access token lives in memory only. The refresh token is kept in localStorage so a
// page reload doesn't sign the user out (trade-off: readable by injected scripts;
// an httpOnly cookie is the stronger option later).
let accessToken: string | null = null;
let onSessionExpired: (() => void) | null = null;

export const tokenStore = {
  get access() { return accessToken; },
  get refresh() { return localStorage.getItem(REFRESH_KEY); },
  set(access: string, refresh: string) {
    accessToken = access;
    localStorage.setItem(REFRESH_KEY, refresh);
  },
  clear() {
    accessToken = null;
    localStorage.removeItem(REFRESH_KEY);
  },
};

export function setSessionExpiredHandler(fn: (() => void) | null) {
  onSessionExpired = fn;
}

export class ApiError extends Error {
  constructor(public status: number, message: string, public code?: string) {
    super(message);
  }
}

async function parse<T>(res: Response): Promise<T> {
  const text = await res.text();
  let body: { message?: string | string[]; code?: string } | null = null;
  try { body = text ? JSON.parse(text) : null; } catch { /* non-JSON body */ }

  if (res.ok) return body as T;

  // Nest validation errors arrive as { message: string[] }
  const message = Array.isArray(body?.message)
    ? body.message.join('. ')
    : body?.message ?? res.statusText ?? 'Request failed';
  throw new ApiError(res.status, message, body?.code);
}

// Single-flight: if several requests (or React StrictMode's double effect) ask to
// refresh at once, they share ONE call. Refresh tokens are single-use, so a second
// parallel call would look like token theft and end every session.
let refreshing: Promise<boolean> | null = null;

export function refreshSession(): Promise<boolean> {
  if (refreshing) return refreshing;
  const token = tokenStore.refresh;
  if (!token) return Promise.resolve(false);

  refreshing = fetch(`${BASE}/auth/staff/refresh`, {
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

interface Options {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** Send the access token (default true). */
  auth?: boolean;
  /** On 401, try a token refresh and retry once (default true). */
  refreshOn401?: boolean;
}

export async function api<T>(path: string, opts: Options = {}): Promise<T> {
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
  return parse<T>(res);
}
