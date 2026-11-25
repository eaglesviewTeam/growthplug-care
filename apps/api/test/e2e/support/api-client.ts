export interface ApiResult<T = any> {
  status: number;
  body: T;
  text: string;
}

let requestCount = 0;
const nextAddress = () => `10.${Math.floor(requestCount / 250) % 250}.${Math.floor(requestCount / 25) % 250}.${(requestCount % 25) + 1}`;

/** A person's session against the running API. Every call returns the status and body; nothing throws on 4xx. */
export class ApiClient {
  token: string | null = null;

  constructor(
    readonly baseUrl: string,
    readonly label = 'anonymous',
  ) {}

  async login(email: string, password: string, path = '/auth/login'): Promise<this> {
    const result = await this.post<{ token?: string }>(path, { email, password });
    if (result.status >= 300 || !result.body?.token) throw new Error(`Sign-in failed for ${email}: ${result.status} ${result.text.slice(0, 200)}`);
    this.token = result.body.token;
    this.signedInAs = email;
    return this;
  }

  signedInAs = '';

  get<T = any>(path: string, query?: Record<string, string | number | boolean | undefined>) {
    const search = query ? `?${new URLSearchParams(Object.entries(query).filter(([, value]) => value !== undefined).map(([key, value]) => [key, String(value)]))}` : '';
    return this.send<T>('GET', `${path}${search}`);
  }
  post<T = any>(path: string, body?: unknown) {
    return this.send<T>('POST', path, body);
  }
  put<T = any>(path: string, body?: unknown) {
    return this.send<T>('PUT', path, body);
  }
  patch<T = any>(path: string, body?: unknown) {
    return this.send<T>('PATCH', path, body);
  }
  delete<T = any>(path: string) {
    return this.send<T>('DELETE', path);
  }
  upload<T = any>(path: string, fields: Record<string, string>, file: { name: string; content: string | Buffer; type?: string }, method: 'POST' | 'PUT' = 'POST') {
    const form = new FormData();
    for (const [key, value] of Object.entries(fields)) form.append(key, value);
    form.append('file', new Blob([file.content], { type: file.type ?? 'text/csv' }), file.name);
    return this.send<T>(method, path, form);
  }

  /** Several files under one field name, the way a browser sends a multiple-file input. */
  uploadMany<T = any>(path: string, field: string, files: Array<{ name: string; content: string | Buffer; type?: string }>) {
    const form = new FormData();
    for (const file of files) form.append(field, new Blob([file.content], { type: file.type ?? 'application/octet-stream' }), file.name);
    return this.send<T>('POST', path, form);
  }

  /** A file download: the status, the bytes and the content type. */
  async download(path: string): Promise<{ status: number; bytes: Buffer; contentType: string }> {
    requestCount++;
    const headers: Record<string, string> = { 'x-forwarded-for': nextAddress() };
    if (this.token) headers['authorization'] = `Bearer ${this.token}`;
    const response = await fetch(`${this.baseUrl}${path}`, { headers });
    return { status: response.status, bytes: Buffer.from(await response.arrayBuffer()), contentType: response.headers.get('content-type') ?? '' };
  }

  private async send<T>(method: string, path: string, body?: unknown): Promise<ApiResult<T>> {
    requestCount++;
    const headers: Record<string, string> = { 'x-forwarded-for': nextAddress() };
    if (this.token) headers['authorization'] = `Bearer ${this.token}`;
    let payload: BodyInit | undefined;
    if (body instanceof FormData) payload = body;
    else if (body !== undefined) {
      headers['content-type'] = 'application/json';
      payload = JSON.stringify(body);
    }
    const response = await fetch(`${this.baseUrl}${path}`, { method, headers, body: payload });
    const text = await response.text();
    let parsed: unknown = text;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      // Not JSON (a CSV or PDF download): the text is returned as it is.
    }
    return { status: response.status, body: parsed as T, text };
  }
}
