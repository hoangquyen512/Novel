export type SessionUser = {
  id: string;
  email: string;
  displayName: string;
  roles: string[];
  emailVerified: boolean;
  authorTosVersion: string | null;
  bio?: string;
  avatarUrl?: string | null;
  socialFacebook?: string | null;
  socialTwitter?: string | null;
  socialWebsite?: string | null;
  status: string;
  csrfToken?: string;
};

export type Problem = {
  detail?: string;
  code?: string;
  errors?: { field: string; message: string }[];
};

let csrfTokenCache: string | null = null;

export function setCsrfToken(token: string | null) {
  csrfTokenCache = token;
}

export async function api<T>(
  path: string,
  options: RequestInit & { json?: unknown } = {},
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (options.json !== undefined) {
    headers.set('Content-Type', 'application/json');
  }
  const method = (options.method || 'GET').toUpperCase();
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method) && csrfTokenCache) {
    headers.set('X-CSRF-Token', csrfTokenCache);
  }
  const res = await fetch(`/api/v1${path}`, {
    ...options,
    headers,
    credentials: 'include',
    body: options.json !== undefined ? JSON.stringify(options.json) : options.body,
  });
  if (res.status === 204) return undefined as T;
  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('json') ? await res.json() : await res.text();
  if (!res.ok) {
    const problem = (typeof data === 'object' && data) || { detail: String(data) };
    const err = new Error(problem.detail || 'Yêu cầu thất bại') as Error & { problem: Problem; status: number };
    err.problem = problem;
    err.status = res.status;
    throw err;
  }
  if (data && typeof data === 'object' && 'csrfToken' in data && data.csrfToken) {
    csrfTokenCache = data.csrfToken as string;
  }
  return data as T;
}

export async function apiForm<T>(path: string, form: FormData): Promise<T> {
  const headers = new Headers();
  if (csrfTokenCache) headers.set('X-CSRF-Token', csrfTokenCache);
  const res = await fetch(`/api/v1${path}`, {
    method: 'POST',
    headers,
    credentials: 'include',
    body: form,
  });
  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('json') ? await res.json() : await res.text();
  if (!res.ok) {
    const problem = (typeof data === 'object' && data) || { detail: String(data) };
    const err = new Error(problem.detail || 'Yêu cầu thất bại') as Error & { problem: Problem; status: number };
    err.problem = problem;
    err.status = res.status;
    throw err;
  }
  return data as T;
}

export async function ensureCsrf() {
  if (csrfTokenCache) return csrfTokenCache;
  const data = await api<{ csrfToken: string }>('/auth/csrf');
  csrfTokenCache = data.csrfToken;
  return csrfTokenCache;
}

export async function fetchMe(): Promise<SessionUser | null> {
  try {
    await ensureCsrf();
    return await api<SessionUser>('/me');
  } catch (e) {
    const err = e as { status?: number };
    if (err.status === 401) return null;
    throw e;
  }
}
