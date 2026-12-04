import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it, before } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createAdminApiHandler } from '../src/index.ts';
import { clearJwksCacheForTests } from '../src/auth/access.ts';
import {
  buildSafeProductImagePath,
  MAX_IMAGE_BYTES,
  validateAndSanitizeImage,
} from '../src/security/image.ts';
import { assertAllowedRepoPath } from '../src/github/client.ts';

const TEST_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(TEST_DIR, '../..');

const ADMIN_ORIGIN = 'https://admin.example.test';
const ACCESS_TEAM_DOMAIN = 'https://daily-edition.cloudflareaccess.com';
const ACCESS_AUD = 'test-access-aud-tag-12345';
const OWNER_EMAIL = 'owner@example.test';
const INITIAL_HEAD_SHA = '1111111111111111111111111111111111111111';
const BASE_TREE_SHA = '2222222222222222222222222222222222222222';
const MOCK_INSTALL_TOKEN = 'ghs_SUPER_SECRET_INSTALL_TOKEN_DO_NOT_LEAK_999';

function bytesToBase64Url(bytes) {
  return Buffer.from(bytes)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

async function generateRsaKeyPair() {
  return crypto.subtle.generateKey(
    {
      name: 'RSASSA-PKCS1-v1_5',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['sign', 'verify']
  );
}

async function exportPrivatePem(privateKey) {
  const der = await crypto.subtle.exportKey('pkcs8', privateKey);
  const b64 = Buffer.from(der).toString('base64').match(/.{1,64}/g).join('\n');
  return `-----BEGIN PRIVATE KEY-----\n${b64}\n-----END PRIVATE KEY-----`;
}

async function exportPublicJwk(publicKey, kid) {
  const jwk = await crypto.subtle.exportKey('jwk', publicKey);
  return { ...jwk, kid, alg: 'RS256', use: 'sig' };
}

async function signJwt(privateKey, header, payload) {
  const h = bytesToBase64Url(Buffer.from(JSON.stringify(header)));
  const p = bytesToBase64Url(Buffer.from(JSON.stringify(payload)));
  const sig = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    privateKey,
    new TextEncoder().encode(`${h}.${p}`)
  );
  return `${h}.${p}.${bytesToBase64Url(new Uint8Array(sig))}`;
}

/** Build a valid minimal PNG with custom dimensions and optional tEXt metadata chunk. */
function buildTestPng(width, height, { includeTextChunk = false, truncate = false } = {}) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const makeChunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const t = Buffer.from(type, 'ascii');
    const crc = Buffer.alloc(4); // structural parser checks lengths & signatures
    return Buffer.concat([len, t, data, crc]);
  };

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB

  const chunks = [sig, makeChunk('IHDR', ihdr)];
  if (includeTextChunk) {
    chunks.push(makeChunk('tEXt', Buffer.from('Comment\0SecretCameraGPSLocation', 'ascii')));
  }
  chunks.push(makeChunk('IDAT', Buffer.from([0x78, 0x9c, 0x01, 0x00, 0x00, 0xff, 0xff, 0x00, 0x00, 0x00, 0x01])));
  if (!truncate) {
    chunks.push(makeChunk('IEND', Buffer.alloc(0)));
  }
  return new Uint8Array(Buffer.concat(chunks));
}

/** Build a valid minimal JPEG with SOF0 dimensions and optional EXIF APP1 segment. */
function buildTestJpeg(width, height, { includeExif = false, truncate = false } = {}) {
  const parts = [Buffer.from([0xff, 0xd8])]; // SOI
  if (includeExif) {
    const exifData = Buffer.from('Exif\0\0GPS_LAT_SECRET_1234', 'ascii');
    const app1Len = Buffer.alloc(2);
    app1Len.writeUInt16BE(exifData.length + 2, 0);
    parts.push(Buffer.from([0xff, 0xe1]), app1Len, exifData);
  }
  // SOF0 segment (length 11: 2 + 1 precision + 2 height + 2 width + 1 components + 3 comp info)
  const sof = Buffer.alloc(13);
  sof[0] = 0xff;
  sof[1] = 0xc0;
  sof.writeUInt16BE(11, 2);
  sof[4] = 8;
  sof.writeUInt16BE(height, 5);
  sof.writeUInt16BE(width, 7);
  sof[9] = 1;
  parts.push(sof);
  // SOS + dummy scan data
  parts.push(Buffer.from([0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00, 0x00]));
  if (!truncate) {
    parts.push(Buffer.from([0xff, 0xd9])); // EOI
  }
  return new Uint8Array(Buffer.concat(parts));
}

/** Stateful mock for Cloudflare Access JWKS + GitHub REST / Git Data API. */
function createMockServices(accessJwk, { failGithub = false, raceOnRefPatch = false } = {}) {
  const blobs = new Map();
  let headSha = INITIAL_HEAD_SHA;
  let commitCounter = 0;
  const commits = [];

  const addFile = (repoPath, content) => {
    const sha = `blob_${blobs.size}_${repoPath.replace(/[^a-z0-9]/gi, '_')}`.padEnd(40, 'a').slice(0, 40);
    blobs.set(sha, { path: repoPath, content });
    return sha;
  };

  // Seed mock repo from real repository data files
  const treeEntries = [];
  for (const rel of [
    'src/data/products.json',
    'src/data/categories.json',
    'src/data/stores.json',
    'src/data/budgets.json',
  ]) {
    const sha = addFile(rel, fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8'));
    treeEntries.push({ path: rel, mode: '100644', type: 'blob', sha });
  }
  for (const img of fs.readdirSync(path.join(REPO_ROOT, 'src/assets/products'))) {
    if (!/\.(jpg|jpeg|png|webp|avif)$/i.test(img)) continue;
    const rel = `src/assets/products/${img}`;
    const sha = addFile(rel, 'BINARY_IMAGE_PLACEHOLDER');
    treeEntries.push({ path: rel, mode: '100644', type: 'blob', sha });
  }
  for (const folder of ['src/content/guides', 'src/content/comparisons']) {
    for (const f of fs.readdirSync(path.join(REPO_ROOT, folder))) {
      if (!f.endsWith('.md')) continue;
      const rel = `${folder}/${f}`;
      const sha = addFile(rel, fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8'));
      treeEntries.push({ path: rel, mode: '100644', type: 'blob', sha });
    }
  }

  let createdBlobs = [];
  let createdTrees = [];

  const mockFetch = async (input, init = {}) => {
    const url = typeof input === 'string' ? input : input.url;
    const method = (init.method || 'GET').toUpperCase();

    // Cloudflare Access JWKS endpoint
    if (url === `${ACCESS_TEAM_DOMAIN}/cdn-cgi/access/certs`) {
      return new Response(JSON.stringify({ keys: [accessJwk] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // GitHub App installation token exchange
    if (url.endsWith('/app/installations/98765/access_tokens') && method === 'POST') {
      if (failGithub === 'auth') {
        return new Response(
          JSON.stringify({ message: `Bad credentials ${MOCK_INSTALL_TOKEN}` }),
          { status: 500 }
        );
      }
      return new Response(
        JSON.stringify({
          token: MOCK_INSTALL_TOKEN,
          expires_at: new Date(Date.now() + 3600_000).toISOString(),
        }),
        { status: 201 }
      );
    }

    if (failGithub === 'api') {
      return new Response(
        JSON.stringify({
          message: `Internal GitHub error with token=${MOCK_INSTALL_TOKEN} private_key=LEAK`,
        }),
        { status: 500 }
      );
    }

    // GET branch ref
    if (url.endsWith('/git/ref/heads/main') && method === 'GET') {
      return new Response(JSON.stringify({ object: { sha: headSha } }), { status: 200 });
    }

    // GET commit
    if (url.includes('/git/commits/') && method === 'GET') {
      return new Response(JSON.stringify({ tree: { sha: BASE_TREE_SHA } }), { status: 200 });
    }

    // GET recursive tree
    if (url.includes('/git/trees/') && method === 'GET') {
      return new Response(JSON.stringify({ tree: treeEntries, truncated: false }), { status: 200 });
    }

    // GET blob
    if (url.includes('/git/blobs/') && method === 'GET') {
      const sha = url.split('/git/blobs/')[1];
      const item = blobs.get(sha);
      if (!item) return new Response('{}', { status: 404 });
      return new Response(
        JSON.stringify({
          content: Buffer.from(item.content, 'utf8').toString('base64'),
          encoding: 'base64',
        }),
        { status: 200 }
      );
    }

    // POST blob
    if (url.endsWith('/git/blobs') && method === 'POST') {
      const body = JSON.parse(init.body);
      const sha = `newblob${createdBlobs.length}`.padEnd(40, 'b');
      createdBlobs.push({ sha, ...body });
      return new Response(JSON.stringify({ sha }), { status: 201 });
    }

    // POST tree
    if (url.endsWith('/git/trees') && method === 'POST') {
      const body = JSON.parse(init.body);
      const sha = `newtree${createdTrees.length}`.padEnd(40, 'c');
      createdTrees.push({ sha, ...body });
      return new Response(JSON.stringify({ sha }), { status: 201 });
    }

    // POST commit
    if (url.endsWith('/git/commits') && method === 'POST') {
      const body = JSON.parse(init.body);
      commitCounter++;
      const sha = `newcommit${commitCounter}`.padEnd(40, 'd');
      commits.push({ sha, ...body });
      return new Response(JSON.stringify({ sha }), { status: 201 });
    }

    // PATCH branch ref
    if (url.endsWith('/git/refs/heads/main') && method === 'PATCH') {
      const body = JSON.parse(init.body);
      assert.equal(body.force, false, 'Branch update must NEVER force-push');
      if (raceOnRefPatch) {
        return new Response(JSON.stringify({ message: 'Update is not a fast forward' }), {
          status: 422,
        });
      }
      headSha = body.sha;
      return new Response(JSON.stringify({ object: { sha: headSha } }), { status: 200 });
    }

    return new Response(JSON.stringify({ message: `Unhandled mock URL: ${method} ${url}` }), {
      status: 404,
    });
  };

  return {
    mockFetch,
    getState: () => ({ headSha, commits, createdBlobs, createdTrees }),
    advanceHead: (sha) => {
      headSha = sha;
    },
  };
}

describe('Session 3G Stage 2 — Secure Admin API & Authentication', () => {
  let accessKeyPair;
  let rogueKeyPair;
  let githubKeyPair;
  let accessJwk;
  let env;

  const NOW_MS = Date.UTC(2026, 11, 4, 12, 0, 0);
  const NOW_SEC = Math.floor(NOW_MS / 1000);

  before(async () => {
    clearJwksCacheForTests();
    accessKeyPair = await generateRsaKeyPair();
    rogueKeyPair = await generateRsaKeyPair();
    githubKeyPair = await generateRsaKeyPair();
    accessJwk = await exportPublicJwk(accessKeyPair.publicKey, 'cf-key-1');
    const githubPem = await exportPrivatePem(githubKeyPair.privateKey);

    env = {
      API_VERSION: '0.1.0-test',
      ACCESS_TEAM_DOMAIN,
      ACCESS_AUD,
      ADMIN_EMAIL_ALLOWLIST: OWNER_EMAIL,
      ADMIN_ORIGIN,
      GITHUB_REPO_OWNER: 'example-owner',
      GITHUB_REPO_NAME: 'daily-edition',
      GITHUB_BRANCH: 'main',
      GITHUB_APP_ID: '12345',
      GITHUB_INSTALLATION_ID: '98765',
      GITHUB_APP_PRIVATE_KEY: githubPem,
    };
  });

  async function makeToken(overrides = {}, signingKey = accessKeyPair.privateKey, kid = 'cf-key-1') {
    return signJwt(
      signingKey,
      { alg: 'RS256', typ: 'JWT', kid },
      {
        iss: ACCESS_TEAM_DOMAIN,
        aud: [ACCESS_AUD],
        exp: NOW_SEC + 600,
        iat: NOW_SEC - 10,
        sub: 'user-owner-1',
        email: OWNER_EMAIL,
        ...overrides,
      }
    );
  }

  // --- 1 to 6: Cloudflare Access Authentication ---
  it('1. Rejects missing authentication (401)', async () => {
    const mock = createMockServices(accessJwk);
    const handler = createAdminApiHandler({ fetchImpl: mock.mockFetch, nowMs: () => NOW_MS });
    const res = await handler(new Request('https://admin-api.example.test/api/health'), env);
    assert.equal(res.status, 401);
    const body = await res.json();
    assert.equal(body.error.code, 'MISSING_TOKEN');
  });

  it('2. Rejects invalid JWT signature signed by another key (401)', async () => {
    const mock = createMockServices(accessJwk);
    const handler = createAdminApiHandler({ fetchImpl: mock.mockFetch, nowMs: () => NOW_MS });
    const badToken = await makeToken({}, rogueKeyPair.privateKey, 'cf-key-1');
    const res = await handler(
      new Request('https://admin-api.example.test/api/health', {
        headers: { 'Cf-Access-Jwt-Assertion': badToken },
      }),
      env
    );
    assert.equal(res.status, 401);
    assert.equal((await res.json()).error.code, 'INVALID_SIGNATURE');
  });

  it('3. Rejects wrong audience claim (401)', async () => {
    const mock = createMockServices(accessJwk);
    const handler = createAdminApiHandler({ fetchImpl: mock.mockFetch, nowMs: () => NOW_MS });
    const token = await makeToken({ aud: ['wrong-audience'] });
    const res = await handler(
      new Request('https://admin-api.example.test/api/health', {
        headers: { 'Cf-Access-Jwt-Assertion': token },
      }),
      env
    );
    assert.equal(res.status, 401);
    assert.equal((await res.json()).error.code, 'INVALID_AUDIENCE');
  });

  it('4. Rejects expired JWT (401)', async () => {
    const mock = createMockServices(accessJwk);
    const handler = createAdminApiHandler({ fetchImpl: mock.mockFetch, nowMs: () => NOW_MS });
    const token = await makeToken({ exp: NOW_SEC - 60 });
    const res = await handler(
      new Request('https://admin-api.example.test/api/health', {
        headers: { 'Cf-Access-Jwt-Assertion': token },
      }),
      env
    );
    assert.equal(res.status, 401);
    assert.equal((await res.json()).error.code, 'TOKEN_EXPIRED');
  });

  it('5. Rejects unauthorized email even with valid signature and forged header (403)', async () => {
    const mock = createMockServices(accessJwk);
    const handler = createAdminApiHandler({ fetchImpl: mock.mockFetch, nowMs: () => NOW_MS });
    const token = await makeToken({ email: 'intruder@evil.test' });
    const res = await handler(
      new Request('https://admin-api.example.test/api/health', {
        headers: {
          'Cf-Access-Jwt-Assertion': token,
          'Cf-Access-Authenticated-User-Email': OWNER_EMAIL, // must be ignored!
        },
      }),
      env
    );
    assert.equal(res.status, 403);
    assert.equal((await res.json()).error.code, 'UNAUTHORIZED_EMAIL');
  });

  it('6. Allows authorized identity on GET /api/health without leaking secrets', async () => {
    const mock = createMockServices(accessJwk);
    const handler = createAdminApiHandler({ fetchImpl: mock.mockFetch, nowMs: () => NOW_MS });
    const token = await makeToken();
    const res = await handler(
      new Request('https://admin-api.example.test/api/health', {
        headers: {
          'Cf-Access-Jwt-Assertion': token,
          Origin: ADMIN_ORIGIN,
        },
      }),
      env
    );
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('Access-Control-Allow-Origin'), ADMIN_ORIGIN);
    assert.equal(res.headers.get('X-Robots-Tag'), 'noindex, nofollow');
    const text = await res.text();
    const body = JSON.parse(text);
    assert.equal(body.status, 'ok');
    assert.equal(body.version, '0.1.0-test');
    assert.ok(!text.includes(OWNER_EMAIL));
    assert.ok(!text.includes('PRIVATE KEY'));
  });

  // --- 7: Read Endpoints ---
  it('7. GET /api/catalog returns current headSha, products, taxonomy, guides, comparisons, and images', async () => {
    const mock = createMockServices(accessJwk);
    const handler = createAdminApiHandler({ fetchImpl: mock.mockFetch, nowMs: () => NOW_MS });
    const token = await makeToken();
    const res = await handler(
      new Request('https://admin-api.example.test/api/catalog', {
        headers: { 'Cf-Access-Jwt-Assertion': token, Origin: ADMIN_ORIGIN },
      }),
      env
    );
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.headSha, INITIAL_HEAD_SHA);
    assert.equal(body.products.length, 36);
    assert.equal(body.categories.length, 7);
    assert.equal(body.stores.length, 6);
    assert.equal(body.budgets.length, 5);
    assert.equal(body.images.length, 36);
    assert.equal(body.guides.length, 2);
    assert.equal(body.comparisons.length, 1);
  });

  // --- 8, 9, 10: Validation, Draft/Sample Isolation, Missing Image ---
  it('8. Rejects invalid catalog writes (forbidden rating + invalid price) with 422 and zero commits', async () => {
    const mock = createMockServices(accessJwk);
    const handler = createAdminApiHandler({ fetchImpl: mock.mockFetch, nowMs: () => NOW_MS });
    const token = await makeToken();
    const res = await handler(
      new Request('https://admin-api.example.test/api/products', {
        method: 'POST',
        headers: {
          'Cf-Access-Jwt-Assertion': token,
          Origin: ADMIN_ORIGIN,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          expectedHeadSha: INITIAL_HEAD_SHA,
          mode: 'create',
          product: {
            slug: 'test-invalid-product',
            title: 'Test Invalid Product With Fake Rating',
            category: 'electronics',
            store: 'amazon',
            price: -100,
            image: 'sony-wh-1000xm5-wireless-anc-headphones.png',
            link: 'https://www.amazon.in/dp/B0TEST001',
            priceCheckedAt: '2026-12-03',
            rating: 4.8,
          },
        }),
      }),
      env
    );
    assert.equal(res.status, 422);
    const body = await res.json();
    const codes = new Set(body.errors.map((e) => e.code));
    assert.ok(codes.has('FORBIDDEN_FIELD'));
    assert.ok(codes.has('INVALID_PRICE'));
    assert.equal(mock.getState().commits.length, 0);
  });

  it('9. Rejects publishing a sample product and defaults new products to draft/non-sample/noindex', async () => {
    const mock = createMockServices(accessJwk);
    const handler = createAdminApiHandler({ fetchImpl: mock.mockFetch, nowMs: () => NOW_MS });
    const token = await makeToken();

    // Attempt to publish existing sample product prd_0001
    const badRes = await handler(
      new Request('https://admin-api.example.test/api/products', {
        method: 'POST',
        headers: {
          'Cf-Access-Jwt-Assertion': token,
          Origin: ADMIN_ORIGIN,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          expectedHeadSha: INITIAL_HEAD_SHA,
          mode: 'update',
          product: { id: 'prd_0001', status: 'published', sampleData: false },
        }),
      }),
      env
    );
    assert.equal(badRes.status, 422);
    assert.equal((await badRes.json()).error.code, 'SAMPLE_DATA_PUBLISHED');
    assert.equal(mock.getState().commits.length, 0);

    // Valid new product creation defaults safely to draft, sampleData: false, indexable: false
    const okRes = await handler(
      new Request('https://admin-api.example.test/api/products', {
        method: 'POST',
        headers: {
          'Cf-Access-Jwt-Assertion': token,
          Origin: ADMIN_ORIGIN,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          expectedHeadSha: INITIAL_HEAD_SHA,
          mode: 'create',
          product: {
            slug: 'new-safe-draft-earbuds',
            title: 'New Safe Draft Wireless Earbuds',
            category: 'electronics',
            subcategory: 'headphones-audio',
            store: 'amazon',
            price: 1999,
            originalPrice: 3499,
            image: 'sony-wh-1000xm5-wireless-anc-headphones.png',
            link: 'https://www.amazon.in/dp/B0NEWSAFE1',
            shortNote: 'Clean draft test product.',
            priceCheckedAt: '2026-12-03',
          },
        }),
      }),
      env
    );
    assert.equal(okRes.status, 201);
    const created = await okRes.json();
    assert.equal(created.product.id, 'prd_0037');
    assert.equal(created.product.status, 'draft');
    assert.equal(created.product.sampleData, false);
    assert.equal(created.product.indexable, false);
    assert.equal(mock.getState().commits.length, 1);
  });

  it('10. Rejects missing image references on POST /api/validate and POST /api/products', async () => {
    const mock = createMockServices(accessJwk);
    const handler = createAdminApiHandler({ fetchImpl: mock.mockFetch, nowMs: () => NOW_MS });
    const token = await makeToken();

    const res = await handler(
      new Request('https://admin-api.example.test/api/products', {
        method: 'POST',
        headers: {
          'Cf-Access-Jwt-Assertion': token,
          Origin: ADMIN_ORIGIN,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          expectedHeadSha: INITIAL_HEAD_SHA,
          mode: 'create',
          product: {
            slug: 'missing-image-product',
            title: 'Product With Missing Image On Disk',
            category: 'electronics',
            store: 'amazon',
            price: 1499,
            image: 'non-existent-file.png',
            link: 'https://www.amazon.in/dp/B0MISSING1',
            priceCheckedAt: '2026-12-03',
          },
        }),
      }),
      env
    );
    assert.equal(res.status, 422);
    const codes = new Set((await res.json()).errors.map((e) => e.code));
    assert.ok(codes.has('MISSING_IMAGE_FILE'));
  });

  // --- 11 & 12: Image Security & Streaming Size Limits ---
  it('11. Rejects SVG, invalid signatures, truncated files, undersized dimensions, and path traversal', () => {
    // SVG disguised as image
    assert.throws(
      () => validateAndSanitizeImage(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>')),
      (err) => err.code === 'SVG_NOT_ALLOWED'
    );
    // Random bytes
    assert.throws(
      () => validateAndSanitizeImage(new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61])), // GIF
      (err) => err.code === 'UNSUPPORTED_IMAGE_SIGNATURE'
    );
    // Truncated PNG (no IEND)
    assert.throws(
      () => validateAndSanitizeImage(buildTestPng(600, 600, { truncate: true })),
      (err) => err.code === 'TRUNCATED_IMAGE'
    );
    // Truncated JPEG (no EOI)
    assert.throws(
      () => validateAndSanitizeImage(buildTestJpeg(600, 600, { truncate: true })),
      (err) => err.code === 'TRUNCATED_IMAGE'
    );
    // Too small (< 400x400)
    assert.throws(
      () => validateAndSanitizeImage(buildTestPng(200, 200)),
      (err) => err.code === 'IMAGE_TOO_SMALL'
    );
    // Path traversal prevention
    assert.throws(
      () => buildSafeProductImagePath('../../.github/workflows/pwn', 'png'),
      (err) => err.code === 'INVALID_PRODUCT_SLUG'
    );
    assert.throws(() => assertAllowedRepoPath('.github/workflows/ci.yml'));
    assert.throws(() => assertAllowedRepoPath('src/assets/products/../../evil.png'));
  });

  it('12. Rejects oversized images (> 2 MB) both directly and via streaming abort on POST /api/images', async () => {
    // Unit check > 2MB
    assert.throws(
      () => validateAndSanitizeImage(new Uint8Array(MAX_IMAGE_BYTES + 1)),
      (err) => err.code === 'IMAGE_TOO_LARGE' && err.status === 413
    );

    // Streaming abort check without Content-Length header
    const mock = createMockServices(accessJwk);
    const handler = createAdminApiHandler({ fetchImpl: mock.mockFetch, nowMs: () => NOW_MS });
    const token = await makeToken();

    let chunksEmitted = 0;
    const oversizedStream = new ReadableStream({
      pull(controller) {
        chunksEmitted++;
        controller.enqueue(new Uint8Array(256 * 1024)); // 256 KB per chunk (up to 10 MB)
        if (chunksEmitted >= 40) controller.close();
      },
    });

    const req = new Request('https://admin-api.example.test/api/images', {
      method: 'POST',
      headers: {
        'Cf-Access-Jwt-Assertion': token,
        Origin: ADMIN_ORIGIN,
        'Content-Type': 'multipart/form-data; boundary=----test',
      },
      body: oversizedStream,
      duplex: 'half',
    });

    const res = await handler(req, env);
    assert.equal(res.status, 413);
    assert.ok(chunksEmitted <= 12, `Stream should abort early before buffering 10 MB (emitted ${chunksEmitted} chunks)`);
  });

  // --- 13: Concurrency Protection ---
  it('13. Returns 409 Conflict for stale expectedHeadSha and concurrent non-fast-forward race', async () => {
    const mock = createMockServices(accessJwk);
    const handler = createAdminApiHandler({ fetchImpl: mock.mockFetch, nowMs: () => NOW_MS });
    const token = await makeToken();

    const staleRes = await handler(
      new Request('https://admin-api.example.test/api/products', {
        method: 'POST',
        headers: {
          'Cf-Access-Jwt-Assertion': token,
          Origin: ADMIN_ORIGIN,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          expectedHeadSha: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
          mode: 'update',
          product: { id: 'prd_0001', shortNote: 'Updated note' },
        }),
      }),
      env
    );
    assert.equal(staleRes.status, 409);
    assert.equal((await staleRes.json()).error.code, 'HEAD_CONFLICT');

    // Race on ref update (422 non-fast-forward from GitHub -> 409)
    const raceMock = createMockServices(accessJwk, { raceOnRefPatch: true });
    const raceHandler = createAdminApiHandler({
      fetchImpl: raceMock.mockFetch,
      nowMs: () => NOW_MS,
    });
    const raceRes = await raceHandler(
      new Request('https://admin-api.example.test/api/products', {
        method: 'POST',
        headers: {
          'Cf-Access-Jwt-Assertion': token,
          Origin: ADMIN_ORIGIN,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          expectedHeadSha: INITIAL_HEAD_SHA,
          mode: 'update',
          product: { id: 'prd_0001', shortNote: 'Updated note during race' },
        }),
      }),
      env
    );
    assert.equal(raceRes.status, 409);
    assert.equal((await raceRes.json()).error.code, 'HEAD_CONFLICT');
  });

  // --- 14: GitHub API Failures Never Leak Credentials ---
  it('14. Sanitizes GitHub API failures and never leaks installation tokens or private keys', async () => {
    const mock = createMockServices(accessJwk, { failGithub: 'api' });
    const handler = createAdminApiHandler({ fetchImpl: mock.mockFetch, nowMs: () => NOW_MS });
    const token = await makeToken();

    const res = await handler(
      new Request('https://admin-api.example.test/api/catalog', {
        headers: { 'Cf-Access-Jwt-Assertion': token, Origin: ADMIN_ORIGIN },
      }),
      env
    );
    assert.equal(res.status, 502);
    const rawText = await res.text();
    assert.ok(!rawText.includes(MOCK_INSTALL_TOKEN), 'Must not leak GitHub installation token');
    assert.ok(!rawText.includes('PRIVATE KEY'), 'Must not leak private key');
    assert.ok(!rawText.includes('LEAK'), 'Must not echo raw upstream GitHub error body');
  });

  // --- 15: Atomic Multi-File Commits + Lossless EXIF/PNG Metadata Stripping ---
  it('15. POST /api/images strips JPEG EXIF losslessly and atomically commits image + products.json + old orphan deletion', async () => {
    const mock = createMockServices(accessJwk);
    const handler = createAdminApiHandler({ fetchImpl: mock.mockFetch, nowMs: () => NOW_MS });
    const token = await makeToken();

    // Verify PNG metadata stripping as well
    const cleanPng = validateAndSanitizeImage(buildTestPng(800, 800, { includeTextChunk: true }));
    assert.equal(cleanPng.metadataStripped, true);
    assert.ok(!Buffer.from(cleanPng.bytes).includes('SecretCameraGPSLocation'));

    // Upload JPEG with EXIF replacing existing .png on prd_0001
    const jpegWithExif = buildTestJpeg(800, 800, { includeExif: true });
    assert.ok(Buffer.from(jpegWithExif).includes('GPS_LAT_SECRET_1234'));

    const form = new FormData();
    form.set('expectedHeadSha', INITIAL_HEAD_SHA);
    form.set('productId', 'prd_0001');
    form.set('imageAlt', 'Updated studio photo of Sony WH-1000XM5');
    // Deliberately spoof extension & mime type to confirm binary detection ignores them
    form.set('file', new File([jpegWithExif], '../../evil.svg', { type: 'image/svg+xml' }));

    const res = await handler(
      new Request('https://admin-api.example.test/api/images', {
        method: 'POST',
        headers: {
          'Cf-Access-Jwt-Assertion': token,
          Origin: ADMIN_ORIGIN,
        },
        body: form,
      }),
      env
    );

    assert.equal(res.status, 201);
    const body = await res.json();
    assert.equal(body.image.format, 'jpeg');
    assert.equal(body.image.filename, 'sony-wh-1000xm5-wireless-anc-headphones.jpg');
    assert.equal(body.image.metadataStripped, true);
    assert.deepEqual(body.committedPaths, [
      'src/assets/products/sony-wh-1000xm5-wireless-anc-headphones.jpg',
      'src/data/products.json',
    ]);
    assert.deepEqual(body.deletedPaths, [
      'src/assets/products/sony-wh-1000xm5-wireless-anc-headphones.png',
    ]);

    // Verify single atomic tree contains image + products.json + old orphan deletion (sha: null)
    const state = mock.getState();
    assert.equal(state.commits.length, 1);
    assert.equal(state.createdTrees.length, 1);
    const treeEntries = state.createdTrees[0].tree;
    assert.equal(treeEntries.length, 3);
    const deletedEntry = treeEntries.find(
      (e) => e.path === 'src/assets/products/sony-wh-1000xm5-wireless-anc-headphones.png'
    );
    assert.equal(deletedEntry.sha, null);

    // Confirm uploaded JPEG blob no longer contains EXIF secret string
    const uploadedImgBlob = state.createdBlobs.find((b) => b.encoding === 'base64');
    const decodedBytes = Buffer.from(uploadedImgBlob.content, 'base64');
    assert.ok(!decodedBytes.includes('GPS_LAT_SECRET_1234'), 'EXIF GPS payload must be stripped');
  });

  // --- Strict Origin / CSRF Enforcement ---
  it('16. Enforces strict CORS allowlist and CSRF Origin requirement on POST requests', async () => {
    const mock = createMockServices(accessJwk);
    const handler = createAdminApiHandler({ fetchImpl: mock.mockFetch, nowMs: () => NOW_MS });
    const token = await makeToken();

    // Disallowed origin
    const evilOriginRes = await handler(
      new Request('https://admin-api.example.test/api/health', {
        headers: { 'Cf-Access-Jwt-Assertion': token, Origin: 'https://evil.example' },
      }),
      env
    );
    assert.equal(evilOriginRes.status, 403);

    // POST without Origin header
    const missingOriginRes = await handler(
      new Request('https://admin-api.example.test/api/validate', {
        method: 'POST',
        headers: { 'Cf-Access-Jwt-Assertion': token, 'Content-Type': 'application/json' },
        body: '{}',
      }),
      env
    );
    assert.equal(missingOriginRes.status, 403);
    assert.equal((await missingOriginRes.json()).error.code, 'MISSING_ORIGIN');
  });

  it('17. POST /api/validate checks proposed changes without committing and supports WebP/AVIF binary validation', async () => {
    const mock = createMockServices(accessJwk);
    const handler = createAdminApiHandler({ fetchImpl: mock.mockFetch, nowMs: () => NOW_MS });
    const token = await makeToken();

    // POST /api/validate returns structured valid report without writing to GitHub
    const res = await handler(
      new Request('https://admin-api.example.test/api/validate', {
        method: 'POST',
        headers: {
          'Cf-Access-Jwt-Assertion': token,
          Origin: ADMIN_ORIGIN,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}),
      }),
      env
    );
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.valid, true);
    assert.equal(body.errors.length, 0);
    assert.equal(mock.getState().commits.length, 0);

    // Valid lossless WebP (VP8L 600x600)
    const w = 600 - 1;
    const h = 600 - 1;
    const vp8lBits = (w & 0x3fff) | ((h & 0x3fff) << 14);
    const webp = Buffer.alloc(30);
    webp.write('RIFF', 0, 'ascii');
    webp.writeUInt32LE(22, 4);
    webp.write('WEBP', 8, 'ascii');
    webp.write('VP8L', 12, 'ascii');
    webp.writeUInt32LE(10, 16);
    webp[20] = 0x2f;
    webp.writeUInt32LE(vp8lBits >>> 0, 21);
    const webpRes = validateAndSanitizeImage(new Uint8Array(webp));
    assert.equal(webpRes.format, 'webp');
    assert.equal(webpRes.width, 600);
    assert.equal(webpRes.height, 600);

    // Valid AVIF ISO-BMFF with ftyp + meta -> iprp -> ipco -> ispe (800x600)
    const makeBox = (type, payload) => {
      const hdr = Buffer.alloc(8);
      hdr.writeUInt32BE(8 + payload.length, 0);
      hdr.write(type, 4, 'ascii');
      return Buffer.concat([hdr, payload]);
    };
    const ispePayload = Buffer.alloc(12);
    ispePayload.writeUInt32BE(800, 4);
    ispePayload.writeUInt32BE(600, 8);
    const metaPayload = Buffer.concat([
      Buffer.alloc(4), // FullBox version + flags
      makeBox('iprp', makeBox('ipco', makeBox('ispe', ispePayload))),
    ]);
    const avif = Buffer.concat([
      makeBox('ftyp', Buffer.from('avif\0\0\0\0mif1avif', 'ascii')),
      makeBox('meta', metaPayload),
    ]);
    const avifRes = validateAndSanitizeImage(new Uint8Array(avif));
    assert.equal(avifRes.format, 'avif');
    assert.equal(avifRes.width, 800);
    assert.equal(avifRes.height, 600);
  });
});
