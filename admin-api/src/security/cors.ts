import type { ResolvedConfig } from '../env.ts';

export const SECURITY_HEADERS: Record<string, string> = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'X-Robots-Tag': 'noindex, nofollow',
  'Referrer-Policy': 'no-referrer',
  Vary: 'Origin',
};

export function getAllowedOrigin(request: Request, config: ResolvedConfig): string | null {
  const origin = request.headers.get('Origin')?.trim() ?? '';
  if (!origin) return null;
  return config.allowedOrigins.has(origin) ? origin : null;
}

export function buildCorsHeaders(allowedOrigin: string | null): Record<string, string> {
  if (!allowedOrigin) return {};
  return {
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Cf-Access-Jwt-Assertion',
    'Access-Control-Max-Age': '600',
  };
}

export function jsonResponse(
  body: unknown,
  status: number,
  allowedOrigin: string | null = null
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...SECURITY_HEADERS,
      ...buildCorsHeaders(allowedOrigin),
    },
  });
}

/**
 * Enforce strict Origin allowlist on state-changing requests (CSRF defense)
 * and reject disallowed cross-origin browser requests on all endpoints.
 */
export function enforceOriginPolicy(
  request: Request,
  config: ResolvedConfig
): { ok: true; allowedOrigin: string | null } | { ok: false; response: Response } {
  const rawOrigin = request.headers.get('Origin')?.trim() ?? '';

  if (request.method === 'OPTIONS') {
    if (!rawOrigin || !config.allowedOrigins.has(rawOrigin)) {
      return {
        ok: false,
        response: jsonResponse({ error: { code: 'ORIGIN_NOT_ALLOWED', message: 'Origin is not permitted.' } }, 403),
      };
    }
    return {
      ok: true,
      allowedOrigin: rawOrigin,
    };
  }

  // If an Origin header is present on ANY request, it MUST match the allowlist
  if (rawOrigin) {
    if (!config.allowedOrigins.has(rawOrigin)) {
      return {
        ok: false,
        response: jsonResponse({ error: { code: 'ORIGIN_NOT_ALLOWED', message: 'Origin is not permitted.' } }, 403),
      };
    }
    return { ok: true, allowedOrigin: rawOrigin };
  }

  // State-changing requests (POST/PUT/PATCH/DELETE) MUST present a valid allowlisted Origin header
  // (defends against cross-site form submissions and non-CORS CSRF vectors).
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return {
      ok: false,
      response: jsonResponse(
        {
          error: {
            code: 'MISSING_ORIGIN',
            message: 'State-changing requests must include an allowlisted Origin header.',
          },
        },
        403
      ),
    };
  }

  return { ok: true, allowedOrigin: null };
}
