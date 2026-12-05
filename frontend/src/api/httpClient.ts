import type { ApiErrorResponse } from './types';

const CSRF_COOKIE_NAME = 'XSRF-TOKEN';
const CSRF_HEADER_NAME = 'X-XSRF-TOKEN';
const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export class ApiError extends Error {
  readonly status: number;
  readonly error: string;
  readonly path: string;
  readonly timestamp: string;
  readonly fieldErrors: Record<string, string>;

  constructor(payload: ApiErrorResponse) {
    super(payload.message || `Error HTTP ${payload.status}`);
    this.name = 'ApiError';
    this.status = payload.status;
    this.error = payload.error;
    this.path = payload.path;
    this.timestamp = payload.timestamp;
    this.fieldErrors = payload.fieldErrors ?? {};
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }

  get isForbidden(): boolean {
    return this.status === 403;
  }

  get isNotFound(): boolean {
    return this.status === 404;
  }

  get isValidationError(): boolean {
    return this.status === 400 && Object.keys(this.fieldErrors).length > 0;
  }
}

export function readCsrfToken(): string | null {
  if (typeof document === 'undefined' || !document.cookie) {
    return null;
  }
  const cookies = document.cookie.split(';');
  for (const rawCookie of cookies) {
    const trimmed = rawCookie.trim();
    if (trimmed.startsWith(`${CSRF_COOKIE_NAME}=`)) {
      const rawValue = trimmed.slice(CSRF_COOKIE_NAME.length + 1);
      try {
        return decodeURIComponent(rawValue);
      } catch {
        return rawValue;
      }
    }
  }
  return null;
}

export function buildQueryString(
  params?: Record<string, string | number | boolean | null | undefined>,
): string {
  if (!params) {
    return '';
  }
  const searchParams = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.set(key, String(value));
    }
  }
  const serialized = searchParams.toString();
  return serialized ? `?${serialized}` : '';
}

export async function parseApiError(response: Response, fallbackPath: string): Promise<ApiError> {
  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    try {
      const json = (await response.json()) as Partial<ApiErrorResponse>;
      return new ApiError({
        timestamp: json.timestamp ?? new Date().toISOString(),
        status: json.status ?? response.status,
        error: json.error ?? (response.statusText || 'Error'),
        message: json.message ?? `Error HTTP ${response.status}`,
        path: json.path ?? fallbackPath,
        fieldErrors: json.fieldErrors ?? {},
      });
    } catch {
      // Fallback a error genérico si el JSON está truncado
    }
  }

  return new ApiError({
    timestamp: new Date().toISOString(),
    status: response.status,
    error: response.statusText || 'Error',
    message:
      response.status === 401
        ? 'No hay una sesión activa. Inicia sesión con Google para continuar.'
        : `No se pudo completar la petición (HTTP ${response.status}).`,
    path: fallbackPath,
    fieldErrors: {},
  });
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  headers?: HeadersInit;
  signal?: AbortSignal;
}

export async function httpRequest<T>(url: string, options: RequestOptions = {}): Promise<T> {
  const method = (options.method ?? 'GET').toUpperCase();
  const headers = new Headers(options.headers);

  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }

  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  let bodyPayload: BodyInit | undefined;

  if (options.body !== undefined) {
    if (isFormData) {
      bodyPayload = options.body as FormData;
    } else {
      if (!headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      bodyPayload = JSON.stringify(options.body);
    }
  }

  if (MUTATING_METHODS.has(method)) {
    const csrfToken = readCsrfToken();
    if (csrfToken && !headers.has(CSRF_HEADER_NAME)) {
      headers.set(CSRF_HEADER_NAME, csrfToken);
    }
  }

  const response = await fetch(url, {
    method,
    credentials: 'include',
    headers,
    body: bodyPayload,
    signal: options.signal,
  });

  if (!response.ok) {
    throw await parseApiError(response, url);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const contentLength = response.headers.get('content-length');
  if (contentLength === '0') {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export const httpClient = {
  get: <T>(url: string, signal?: AbortSignal) => httpRequest<T>(url, { method: 'GET', signal }),
  post: <T>(url: string, body?: unknown, signal?: AbortSignal) =>
    httpRequest<T>(url, { method: 'POST', body, signal }),
  put: <T>(url: string, body?: unknown, signal?: AbortSignal) =>
    httpRequest<T>(url, { method: 'PUT', body, signal }),
  patch: <T>(url: string, body?: unknown, signal?: AbortSignal) =>
    httpRequest<T>(url, { method: 'PATCH', body, signal }),
  delete: <T = void>(url: string, signal?: AbortSignal) =>
    httpRequest<T>(url, { method: 'DELETE', signal }),
};
