export class HttpError extends Error {
  status: number;
  code?: string;
  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function jsonResponse(
  data: unknown,
  status = 200,
  extraHeaders: Record<string, string | string[]> = {},
): Response {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  for (const [key, value] of Object.entries(extraHeaders)) {
    if (Array.isArray(value)) {
      for (const v of value) headers.append(key, v);
    } else {
      headers.set(key, value);
    }
  }
  return new Response(JSON.stringify(data), { status, headers });
}

export function errorResponse(err: unknown): Response {
  if (err instanceof HttpError) {
    return jsonResponse({ error: err.message, code: err.code }, err.status);
  }
  if (err && typeof err === 'object' && 'name' in err && (err as { name: string }).name === 'ZodError') {
    const zErr = err as { issues?: Array<{ path: (string | number)[]; message: string }> };
    const message = zErr.issues?.[0]
      ? `${zErr.issues[0].path.join('.') || 'field'}: ${zErr.issues[0].message}`
      : 'Invalid request data';
    return jsonResponse({ error: message, issues: zErr.issues ?? [] }, 400);
  }
  // Safe Postgres unique/fk errors
  const pgCode =
    err && typeof err === 'object'
      ? (err as { code?: string; cause?: { code?: string } }).code ??
        (err as { cause?: { code?: string } }).cause?.code
      : undefined;
  if (pgCode === '23505') {
    return jsonResponse({ error: 'A record with that unique value already exists.' }, 409);
  }
  if (pgCode === '23503') {
    return jsonResponse({ error: 'Referenced record does not exist or cannot be removed.' }, 400);
  }
  console.error('[API Error]', err);
  return jsonResponse({ error: 'An unexpected server error occurred.' }, 500);
}

export function assertSameOrigin(req: Request): void {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return;
  const origin = req.headers.get('origin');
  if (!origin) return; // Non-browser clients / curl / Netlify internal calls
  try {
    const originUrl = new URL(origin);
    const reqUrl = new URL(req.url);
    const allowedOrigins = new Set([reqUrl.origin]);
    if (process.env.APP_ORIGIN) {
      try {
        allowedOrigins.add(new URL(process.env.APP_ORIGIN).origin);
      } catch {
        // ignore invalid env
      }
    }
    if (process.env.URL) {
      try {
        allowedOrigins.add(new URL(process.env.URL).origin);
      } catch {
        // ignore
      }
    }
    if (process.env.DEPLOY_PRIME_URL) {
      try {
        allowedOrigins.add(new URL(process.env.DEPLOY_PRIME_URL).origin);
      } catch {
        // ignore
      }
    }
    if (!allowedOrigins.has(originUrl.origin) && originUrl.host !== req.headers.get('host')) {
      throw new HttpError(403, 'Cross-origin request blocked.');
    }
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(403, 'Invalid request origin.');
  }
}

export async function readJson<T>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new HttpError(400, 'Request body must be valid JSON.');
  }
}

export function getApiSubpath(req: Request, functionName: string): string {
  const url = new URL(req.url);
  const prefixes = [`/.netlify/functions/${functionName}`, `/api/${functionName}`];
  for (const prefix of prefixes) {
    if (url.pathname === prefix) return '/';
    if (url.pathname.startsWith(prefix + '/')) {
      return url.pathname.slice(prefix.length) || '/';
    }
  }
  return url.pathname;
}
