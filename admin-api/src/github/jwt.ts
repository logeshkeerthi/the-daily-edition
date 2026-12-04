/**
 * Server-side GitHub App RS256 JWT generation using Web Crypto API.
 * Supports both PKCS#8 (`BEGIN PRIVATE KEY`) and GitHub's native PKCS#1 (`BEGIN RSA PRIVATE KEY`).
 */

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function encodeDerLength(len: number): Uint8Array {
  if (len < 0x80) return new Uint8Array([len]);
  const octets: number[] = [];
  let n = len;
  while (n > 0) {
    octets.unshift(n & 0xff);
    n >>= 8;
  }
  return new Uint8Array([0x80 | octets.length, ...octets]);
}

function concatBytes(...chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

/**
 * Wrap a PKCS#1 RSAPrivateKey DER buffer inside a PKCS#8 PrivateKeyInfo envelope
 * so WebCrypto `importKey('pkcs8', ...)` accepts GitHub App `.pem` files directly.
 */
function wrapPkcs1InPkcs8(pkcs1Der: Uint8Array): Uint8Array {
  // INTEGER 0 (version)
  const version = new Uint8Array([0x02, 0x01, 0x00]);
  // SEQUENCE { OID rsaEncryption (1.2.840.113549.1.1.1), NULL }
  const algorithmId = new Uint8Array([
    0x30, 0x0d, 0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01, 0x05, 0x00,
  ]);
  // OCTET STRING containing the PKCS#1 DER bytes
  const privateKeyOctet = concatBytes(
    new Uint8Array([0x04]),
    encodeDerLength(pkcs1Der.length),
    pkcs1Der
  );
  const body = concatBytes(version, algorithmId, privateKeyOctet);
  return concatBytes(new Uint8Array([0x30]), encodeDerLength(body.length), body);
}

function pemToPkcs8Der(rawPem: string): Uint8Array {
  // Handle escaped `\n` sequences commonly stored in single-line env vars/secrets
  const normalized = rawPem.replace(/\\n/g, '\n').trim();
  const isPkcs1 = normalized.includes('-----BEGIN RSA PRIVATE KEY-----');
  const isPkcs8 = normalized.includes('-----BEGIN PRIVATE KEY-----');
  if (!isPkcs1 && !isPkcs8) {
    throw new Error('Unsupported GitHub App private key PEM format.');
  }

  const base64Body = normalized
    .replace(/-----BEGIN (?:RSA )?PRIVATE KEY-----/g, '')
    .replace(/-----END (?:RSA )?PRIVATE KEY-----/g, '')
    .replace(/\s+/g, '');

  const binary = atob(base64Body);
  const der = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    der[i] = binary.charCodeAt(i);
  }

  return isPkcs1 ? wrapPkcs1InPkcs8(der) : der;
}

/**
 * Create a short-lived GitHub App JWT (valid for 9 minutes, backdated 60s for clock drift).
 */
export async function createGitHubAppJwt(
  appId: string,
  privateKeyPem: string,
  nowMs = Date.now()
): Promise<string> {
  const pkcs8 = pemToPkcs8Der(privateKeyPem);
  const cryptoKey = await crypto.subtle.importKey(
    'pkcs8',
    pkcs8,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const nowSec = Math.floor(nowMs / 1000);
  const header = { alg: 'RS256', typ: 'JWT' };
  const payload = {
    iat: nowSec - 60,
    exp: nowSec + 9 * 60,
    iss: appId,
  };

  const encoder = new TextEncoder();
  const encodedHeader = bytesToBase64Url(encoder.encode(JSON.stringify(header)));
  const encodedPayload = bytesToBase64Url(encoder.encode(JSON.stringify(payload)));
  const signingInput = `${encodedHeader}.${encodedPayload}`;

  const sigBuffer = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    cryptoKey,
    encoder.encode(signingInput)
  );
  const encodedSig = bytesToBase64Url(new Uint8Array(sigBuffer));
  return `${signingInput}.${encodedSig}`;
}
