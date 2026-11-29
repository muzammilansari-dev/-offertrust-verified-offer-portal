export class ApiError extends Error {
  status: number;
  issues?: Array<{ path: string; message: string }>;

  constructor(
    message: string,
    status: number,
    issues?: Array<{ path: string; message: string }>
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.issues = issues;
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const headers = new Headers(options.headers || {});

  if (method !== 'GET' && method !== 'HEAD') {
    headers.set('X-Requested-With', 'XMLHttpRequest');
    if (options.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
  }

  const response = await fetch(path, {
    ...options,
    headers,
    credentials: 'include',
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    const errPayload = typeof data === 'object' && data !== null ? data : {};
    throw new ApiError(
      (errPayload as { error?: string }).error || `Request failed (${response.status})`,
      response.status,
      (errPayload as { issues?: Array<{ path: string; message: string }> }).issues
    );
  }

  return data as T;
}
