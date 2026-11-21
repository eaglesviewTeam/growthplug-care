import type { ApiClient, ApiClientOptions, QueryParams } from './api-client.types';

const GENERIC_SERVER_ERROR = 'Something went wrong on our side. Please try again in a moment.';
const NETWORK_ERROR = 'We could not reach the server. Check your connection and try again.';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

function toQueryString(query?: QueryParams): string {
  if (!query) return '';
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query as Record<string, unknown>)) {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value));
  }
  const text = params.toString();
  return text ? `?${text}` : '';
}

/** 5xx and network failures get a generic message; 4xx messages are written for people and pass through. */
async function toError(response: Response): Promise<ApiError> {
  if (response.status >= 500) return new ApiError(GENERIC_SERVER_ERROR, response.status);
  let message = 'The request could not be completed.';
  try {
    const body = await response.json();
    message = Array.isArray(body.message) ? body.message[0] : (body.message ?? message);
  } catch {
    /* keep the default */
  }
  return new ApiError(message, response.status);
}

export function createApiClient(options: ApiClientOptions): ApiClient {
  async function send(method: string, path: string, init: { query?: QueryParams; body?: unknown; form?: FormData } = {}): Promise<Response> {
    const token = options.getToken();
    const headers: Record<string, string> = {};
    if (token) headers['authorization'] = `Bearer ${token}`;
    if (init.body !== undefined) headers['content-type'] = 'application/json';
    let response: Response;
    try {
      response = await fetch(`${options.baseUrl}${path}${toQueryString(init.query)}`, {
        method,
        headers,
        body: init.form ?? (init.body !== undefined ? JSON.stringify(init.body) : undefined),
      });
    } catch {
      throw new ApiError(NETWORK_ERROR, 0);
    }
    if (response.status === 401 && !path.startsWith('/auth/') && !path.startsWith('/admin/auth/')) options.onUnauthorized();
    if (!response.ok) throw await toError(response);
    return response;
  }

  async function json<T>(method: string, path: string, init?: { query?: QueryParams; body?: unknown; form?: FormData }): Promise<T> {
    const response = await send(method, path, init);
    if (response.status === 204) return undefined as T;
    const text = await response.text();
    return (text ? JSON.parse(text) : undefined) as T;
  }

  return {
    get: (path, query) => json('GET', path, { query }),
    post: (path, body) => json('POST', path, { body: body ?? {} }),
    patch: (path, body) => json('PATCH', path, { body: body ?? {} }),
    put: (path, body) => json('PUT', path, { body: body ?? {} }),
    delete: (path) => json('DELETE', path),
    upload: (path, form) => json('POST', path, { form }),
    download: async (path) => (await send('GET', path)).blob(),
  };
}
