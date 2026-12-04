import type { ResolvedConfig } from '../env.ts';

export interface VerifiedAdminIdentity {
  email: string;
  subject: string;
  issuer: string;
  expiresAt: number;
}

export class AuthError extends Error {
  readonly status: 401 | 403;
  readonly code: string;

  constructor(status: 401 | 403, code: string, message: string) {
    super(message);
    this.name = 'AuthError';
    this.status = status;
    this.code = code;
  }
}

interface JwksKey extends Partial<JsonWebKey> {
  kid?: string;
}

interface JwksCacheEntry {
  keys: JwksKey[];
  fetchedAt: number;
}

const JWKS_TTL_MS = 5 * 60 * 1000;
const CLOCK_SKEW_SECONDS = 5;
const jwksCache = new Map<string, JwksCacheEntry>();

export function clearJwksCacheForTests(): void {
  jwksCache.clear();
}

function base64UrlToUint8Array(input: string): Uint8Array {
  if (!/^[A-Za-z0-9_-]+$/.test(input)) {
    throw new AuthError(401, 'MALFORMED_TOKEN', 'Authentication token encoding is invalid.');
  }
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (input.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function decodeJsonSegment<T>(segment: string): T {
  try {
    const bytes = base64UrlToUint8Array(segment);
    const text = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Not a JSON object');
    }
    return parsed as T;
  } catch (err) {
    if (err instanceof AuthError) throw err;
    throw new AuthError(401, 'MALFORMED_TOKEN', 'Authentication token payload is invalid.');
  }
}

async function fetchJwks(
  certsUrl: string,
  fetchImpl: typeof fetch,
  nowMs: number,
  forceRefresh = false
): Promise<JwksKey[]> {
  const cached = jwksCache.get(certsUrl);
  if (!forceRefresh && cached && nowMs - cached.fetchedAt < JWKS_TTL_MS) {
    return cached.keys;
  }

  let res: Response;
  try {
    res = await fetchImpl(certsUrl, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
  } catch {
    throw new AuthError(401, 'JWKS_UNAVAILABLE', 'Unable to verify authentication signature.');
  }

  if (!res.ok) {
    throw new AuthError(401, 'JWKS_UNAVAILABLE', 'Unable to verify authentication signature.');
  }

  let data: { keys?: unknown };
  try {
    data = (await res.json()) as { keys?: unknown };
  } catch {
    throw new AuthError(401, 'JWKS_INVALID', 'Authentication key set response is invalid.');
  }

  if (!Array.isArray(data?.keys)) {
    throw new AuthError(401, 'JWKS_INVALID', 'Authentication key set contains no keys.');
  }

  const keys = data.keys.filter((k): k is JwksKey => Boolean(k && typeof k === 'object'));
  jwksCache.set(certsUrl, { keys, fetchedAt: nowMs });
  return keys;
}

async function importRsaVerifyKey(jwk: JwksKey): Promise<CryptoKey> {
  if (jwk.kty !== 'RSA' || !jwk.n || !jwk.e) {
    throw new AuthError(401, 'UNSUPPORTED_KEY', 'Unsupported signing key format.');
  }
  return crypto.subtle.importKey(
    'jwk',
    { kty: 'RSA', n: jwk.n, e: jwk.e, alg: 'RS256', ext: true },
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify']
  );
}

interface AccessJwtHeader {
  alg?: unknown;
  kid?: unknown;
  typ?: unknown;
}

interface AccessJwtPayload {
  iss?: unknown;
  aud?: unknown;
  exp?: unknown;
  nbf?: unknown;
  iat?: unknown;
  sub?: unknown;
  email?: unknown;
}

/**
 * Cryptographically verify the Cloudflare Access `Cf-Access-Jwt-Assertion` JWT
 * against Cloudflare's published JWKS endpoint, then enforce issuer, audience,
 * expiration, and the explicit owner email allowlist.
 *
 * Never trusts ordinary headers (e.g. Cf-Access-Authenticated-User-Email) or body fields.
 */
export async function verifyCloudflareAccessRequest(
  request: Request,
  config: ResolvedConfig,
  options: { fetchImpl?: typeof fetch; nowMs?: number } = {}
): Promise<VerifiedAdminIdentity> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const nowMs = options.nowMs ?? Date.now();
  const nowSec = Math.floor(nowMs / 1000);

  const rawToken = request.headers.get('Cf-Access-Jwt-Assertion')?.trim() ?? '';
  if (!rawToken) {
    throw new AuthError(401, 'MISSING_TOKEN', 'Authentication is required.');
  }

  const parts = rawToken.split('.');
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
    throw new AuthError(401, 'MALFORMED_TOKEN', 'Authentication token format is invalid.');
  }

  const [headerSeg, payloadSeg, sigSeg] = parts;
  const header = decodeJsonSegment<AccessJwtHeader>(headerSeg);
  if (header.alg !== 'RS256') {
    throw new AuthError(401, 'UNSUPPORTED_ALG', 'Authentication token algorithm is not permitted.');
  }
  if (typeof header.kid !== 'string' || !header.kid.trim()) {
    throw new AuthError(401, 'MISSING_KID', 'Authentication token key identifier is missing.');
  }

  const payload = decodeJsonSegment<AccessJwtPayload>(payloadSeg);
  const certsUrl = `${config.accessTeamDomain}/cdn-cgi/access/certs`;

  let keys = await fetchJwks(certsUrl, fetchImpl, nowMs, false);
  let matchingJwk = keys.find((k) => k.kid === header.kid);
  if (!matchingJwk) {
    // Allow one forced refresh in case Cloudflare rotated signing keys
    keys = await fetchJwks(certsUrl, fetchImpl, nowMs, true);
    matchingJwk = keys.find((k) => k.kid === header.kid);
  }
  if (!matchingJwk) {
    throw new AuthError(401, 'UNKNOWN_KID', 'Authentication signing key was not recognized.');
  }

  let cryptoKey: CryptoKey;
  try {
    cryptoKey = await importRsaVerifyKey(matchingJwk);
  } catch (err) {
    if (err instanceof AuthError) throw err;
    throw new AuthError(401, 'INVALID_KEY', 'Authentication signing key could not be loaded.');
  }

  const signingInput = new TextEncoder().encode(`${headerSeg}.${payloadSeg}`);
  const signatureBytes = base64UrlToUint8Array(sigSeg);

  const signatureValid = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    cryptoKey,
    signatureBytes,
    signingInput
  );
  if (!signatureValid) {
    throw new AuthError(401, 'INVALID_SIGNATURE', 'Authentication token signature is invalid.');
  }

  // Issuer check
  const issuer = typeof payload.iss === 'string' ? payload.iss.replace(/\/+$/, '') : '';
  if (issuer !== config.accessTeamDomain) {
    throw new AuthError(401, 'INVALID_ISSUER', 'Authentication token issuer does not match.');
  }

  // Audience check (Cloudflare Access encodes aud as a string array or string)
  const audMatches =
    typeof payload.aud === 'string'
      ? payload.aud === config.accessAud
      : Array.isArray(payload.aud) && payload.aud.includes(config.accessAud);
  if (!audMatches) {
    throw new AuthError(401, 'INVALID_AUDIENCE', 'Authentication token audience does not match.');
  }

  // Expiration & not-before checks
  if (typeof payload.exp !== 'number' || !Number.isFinite(payload.exp)) {
    throw new AuthError(401, 'MISSING_EXP', 'Authentication token expiration is missing.');
  }
  if (nowSec >= payload.exp + CLOCK_SKEW_SECONDS) {
    throw new AuthError(401, 'TOKEN_EXPIRED', 'Authentication token has expired.');
  }
  if (typeof payload.nbf === 'number' && Number.isFinite(payload.nbf)) {
    if (nowSec + CLOCK_SKEW_SECONDS < payload.nbf) {
      throw new AuthError(401, 'TOKEN_NOT_YET_VALID', 'Authentication token is not yet valid.');
    }
  }

  // Explicit owner email allowlist check (from verified JWT claim only)
  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  if (!email || !config.allowedEmails.has(email)) {
    throw new AuthError(403, 'UNAUTHORIZED_EMAIL', 'Authenticated account is not authorized.');
  }

  const subject = typeof payload.sub === 'string' && payload.sub.trim() ? payload.sub.trim() : email;

  return {
    email,
    subject,
    issuer,
    expiresAt: payload.exp,
  };
}
