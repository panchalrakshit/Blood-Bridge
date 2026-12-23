export const API_URL = (import.meta.env.VITE_API_URL as string | undefined) || 'http://localhost:4000';

export class ApiError extends Error { status: number; constructor(msg: string, status: number) { super(msg); this.status = status; } }

export const tokenStore = {
  get access() { return localStorage.getItem('bb-access'); },
  get refresh() { return localStorage.getItem('bb-refresh'); },
  set(access?: string | null, refresh?: string | null) {
    if (access) localStorage.setItem('bb-access', access);
    if (refresh) localStorage.setItem('bb-refresh', refresh);
  },
  clear() { localStorage.removeItem('bb-access'); localStorage.removeItem('bb-refresh'); },
};

let refreshing: Promise<boolean> | null = null;
async function tryRefresh(): Promise<boolean> {
  if (!tokenStore.refresh) return false;
  if (!refreshing) {
    refreshing = (async () => {
      try {
        const res = await fetch(`${API_URL}/api/auth/refresh`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken: tokenStore.refresh }),
        });
        const body = await res.json().catch(() => null);
        if (!res.ok || body?.success === false) return false;
        const d = body?.data ?? body;
        tokenStore.set(d?.accessToken || d?.token, d?.refreshToken);
        return !!(d?.accessToken || d?.token);
      } catch { return false; } finally { setTimeout(() => { refreshing = null; }, 0); }
    })();
  }
  return refreshing;
}

async function request<T = any>(path: string, opts: RequestInit = {}, retry = true): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...opts,
      headers: {
        'Content-Type': 'application/json',
        ...(tokenStore.access ? { Authorization: `Bearer ${tokenStore.access}` } : {}),
        ...(opts.headers || {}),
      },
    });
  } catch { throw new ApiError('Cannot reach the BloodBridge server. Check that the backend is running.', 0); }
  if (res.status === 401 && retry && !path.includes('/api/auth/')) {
    if (await tryRefresh()) return request<T>(path, opts, false);
    tokenStore.clear();
    window.dispatchEvent(new Event('bb:unauthorized'));
  }
  const body = await res.json().catch(() => null);
  if (!res.ok || body?.success === false) {
    const msg = body?.error?.message || body?.error || body?.message || `Request failed (${res.status})`;
    throw new ApiError(typeof msg === 'string' ? msg : 'Request failed', res.status);
  }
  return (body && 'data' in body ? body.data : body) as T;
}

export const api = {
  get: <T = any>(p: string) => request<T>(p),
  post: <T = any>(p: string, data?: any) => request<T>(p, { method: 'POST', body: JSON.stringify(data ?? {}) }),
  patch: <T = any>(p: string, data?: any) => request<T>(p, { method: 'PATCH', body: JSON.stringify(data ?? {}) }),
  put: <T = any>(p: string, data?: any) => request<T>(p, { method: 'PUT', body: JSON.stringify(data ?? {}) }),
  del: <T = any>(p: string) => request<T>(p, { method: 'DELETE' }),
};
export function qs(params: Record<string, any>): string {
  const u = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') u.set(k, String(v)); });
  const s = u.toString(); return s ? `?${s}` : '';
}
