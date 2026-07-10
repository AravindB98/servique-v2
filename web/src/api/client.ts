/** Fetch wrapper with JWT auth and automatic refresh-token rotation. */

const BASE = '/api/v1';

let accessToken: string | null = localStorage.getItem('sq_access');
let refreshToken: string | null = localStorage.getItem('sq_refresh');

export function setTokens(access: string | null, refresh: string | null) {
  accessToken = access;
  refreshToken = refresh;
  if (access) localStorage.setItem('sq_access', access);
  else localStorage.removeItem('sq_access');
  if (refresh) localStorage.setItem('sq_refresh', refresh);
  else localStorage.removeItem('sq_refresh');
}

export function getRefreshToken() {
  return refreshToken;
}

export class ApiRequestError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function rawRequest(path: string, options: RequestInit = {}) {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>)
  };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  return fetch(`${BASE}${path}`, { ...options, headers });
}

async function tryRefresh(): Promise<boolean> {
  if (!refreshToken) return false;
  const res = await fetch(`${BASE}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken })
  });
  if (!res.ok) {
    setTokens(null, null);
    return false;
  }
  const data = await res.json();
  setTokens(data.accessToken, data.refreshToken);
  return true;
}

export async function api<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  let res = await rawRequest(path, options);
  if (res.status === 401 && (await tryRefresh())) {
    res = await rawRequest(path, options);
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiRequestError(res.status, body?.error?.message ?? `Request failed (${res.status})`);
  }
  return body as T;
}

export const get = <T = any>(path: string) => api<T>(path);
export const post = <T = any>(path: string, data?: unknown) =>
  api<T>(path, { method: 'POST', body: data === undefined ? undefined : JSON.stringify(data) });
export const patch = <T = any>(path: string, data: unknown) =>
  api<T>(path, { method: 'PATCH', body: JSON.stringify(data) });
export const del = <T = any>(path: string) => api<T>(path, { method: 'DELETE' });

export const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;
export const dt = (iso: string) => new Date(iso).toLocaleString();
