import type { ResolvedConfig } from '../env.ts';
import { createGitHubAppJwt } from './jwt.ts';

export class ConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConflictError';
  }
}

export class GitHubApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'GitHubApiError';
    this.status = status;
  }
}

export interface RepoFileChange {
  path: string;
  /** Omit (or set delete: true) to delete an existing file from the tree. */
  content?: string | Uint8Array;
  delete?: boolean;
}

export interface RepoEditorialBlob {
  slug: string;
  path: string;
  sha: string;
  content: string;
}

export interface RepoSnapshot {
  headSha: string;
  treeSha: string;
  fileShas: Record<string, string>;
  productsRaw: string;
  categoriesRaw: string;
  storesRaw: string;
  budgetsRaw: string;
  imageFiles: string[];
  guides: RepoEditorialBlob[];
  comparisons: RepoEditorialBlob[];
}

export interface AtomicCommitResult {
  previousHeadSha: string;
  commitSha: string;
  treeSha: string;
  committedPaths: string[];
  deletedPaths: string[];
}

const ALLOWED_STATIC_PATHS = new Set([
  'src/data/products.json',
  'src/data/categories.json',
  'src/data/stores.json',
  'src/data/budgets.json',
]);

const ALLOWED_IMAGE_PATH_RE = /^src\/assets\/products\/[a-z0-9]+(?:-[a-z0-9]+)*\.(?:jpg|jpeg|png|webp|avif)$/;
const ALLOWED_GUIDE_PATH_RE = /^src\/content\/guides\/[a-z0-9]+(?:-[a-z0-9]+)*\.md$/;
const ALLOWED_COMPARISON_PATH_RE = /^src\/content\/comparisons\/[a-z0-9]+(?:-[a-z0-9]+)*\.md$/;

/**
 * Strict repository path allowlist — prevents arbitrary file reads/writes or path traversal.
 */
export function assertAllowedRepoPath(repoPath: string): void {
  if (
    !repoPath ||
    repoPath.startsWith('/') ||
    repoPath.includes('..') ||
    repoPath.includes('\\') ||
    repoPath.includes('\0')
  ) {
    throw new GitHubApiError(400, 'Repository path is not permitted.');
  }
  const ok =
    ALLOWED_STATIC_PATHS.has(repoPath) ||
    ALLOWED_IMAGE_PATH_RE.test(repoPath) ||
    ALLOWED_GUIDE_PATH_RE.test(repoPath) ||
    ALLOWED_COMPARISON_PATH_RE.test(repoPath);
  if (!ok) {
    throw new GitHubApiError(400, 'Repository path is outside the allowed content directories.');
  }
}

function bytesToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    parts.push(String.fromCharCode(...slice));
  }
  return btoa(parts.join(''));
}

function base64ToUtf8(b64: string): string {
  const clean = b64.replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

interface TreeEntry {
  path: string;
  mode: string;
  type: string;
  sha: string;
}

export class GitHubRepoClient {
  private readonly config: ResolvedConfig;
  private readonly fetchImpl: typeof fetch;
  private cachedToken: { token: string; expiresAtMs: number } | null = null;

  constructor(config: ResolvedConfig, fetchImpl: typeof fetch = fetch) {
    this.config = config;
    this.fetchImpl = fetchImpl;
  }

  private repoUrl(subPath: string): string {
    const owner = encodeURIComponent(this.config.githubOwner);
    const repo = encodeURIComponent(this.config.githubRepo);
    return `${this.config.githubApiBaseUrl}/repos/${owner}/${repo}${subPath}`;
  }

  /**
   * Exchange a short-lived GitHub App JWT for a repository-scoped installation token.
   * Never logs or exposes the token or private key.
   */
  private async getInstallationToken(nowMs = Date.now()): Promise<string> {
    if (this.cachedToken && nowMs < this.cachedToken.expiresAtMs - 60_000) {
      return this.cachedToken.token;
    }

    let appJwt: string;
    try {
      appJwt = await createGitHubAppJwt(
        this.config.githubAppId,
        this.config.githubPrivateKeyPem,
        nowMs
      );
    } catch {
      throw new GitHubApiError(502, 'Repository authentication setup failed.');
    }

    const url = `${this.config.githubApiBaseUrl}/app/installations/${encodeURIComponent(this.config.githubInstallationId)}/access_tokens`;
    let res: Response;
    try {
      res = await this.fetchImpl(url, {
        method: 'POST',
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${appJwt}`,
          'Content-Type': 'application/json',
          'User-Agent': 'daily-edition-admin-api',
          'X-GitHub-Api-Version': '2022-11-28',
        },
        body: JSON.stringify({
          repositories: [this.config.githubRepo],
          permissions: { contents: 'write' },
        }),
      });
    } catch {
      throw new GitHubApiError(502, 'Upstream repository service is unreachable.');
    }

    if (!res.ok) {
      throw new GitHubApiError(502, 'Upstream repository authentication failed.');
    }

    let payload: { token?: unknown; expires_at?: unknown };
    try {
      payload = (await res.json()) as { token?: unknown; expires_at?: unknown };
    } catch {
      throw new GitHubApiError(502, 'Upstream repository authentication returned invalid data.');
    }

    if (typeof payload.token !== 'string' || !payload.token) {
      throw new GitHubApiError(502, 'Upstream repository authentication did not return a token.');
    }

    const parsedExp =
      typeof payload.expires_at === 'string' ? Date.parse(payload.expires_at) : nowMs + 30 * 60_000;
    this.cachedToken = {
      token: payload.token,
      expiresAtMs: Number.isFinite(parsedExp) ? parsedExp : nowMs + 30 * 60_000,
    };
    return payload.token;
  }

  private async requestJson<T>(
    url: string,
    init: { method?: string; body?: unknown } = {}
  ): Promise<{ status: number; data: T }> {
    const token = await this.getInstallationToken();
    let res: Response;
    try {
      res = await this.fetchImpl(url, {
        method: init.method ?? 'GET',
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${token}`,
          'User-Agent': 'daily-edition-admin-api',
          'X-GitHub-Api-Version': '2022-11-28',
          ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        },
        body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      });
    } catch {
      throw new GitHubApiError(502, 'Upstream repository request failed.');
    }

    if (!res.ok) {
      // Never return raw GitHub body or headers to callers (prevents token/internal leakage)
      throw new GitHubApiError(
        res.status === 404 ? 404 : res.status === 409 || res.status === 422 ? res.status : 502,
        res.status === 404
          ? 'Requested repository resource was not found.'
          : 'Upstream repository operation failed.'
      );
    }

    try {
      const data = (await res.json()) as T;
      return { status: res.status, data };
    } catch {
      throw new GitHubApiError(502, 'Upstream repository returned malformed JSON.');
    }
  }

  async getHeadSha(): Promise<string> {
    const branch = encodeURIComponent(this.config.githubBranch);
    const { data } = await this.requestJson<{ object?: { sha?: string } }>(
      this.repoUrl(`/git/ref/heads/${branch}`)
    );
    const sha = data?.object?.sha;
    if (typeof sha !== 'string' || !/^[0-9a-f]{40}$/i.test(sha)) {
      throw new GitHubApiError(502, 'Repository branch HEAD reference is invalid.');
    }
    return sha;
  }

  async readBlobUtf8(blobSha: string): Promise<string> {
    const { data } = await this.requestJson<{ content?: string; encoding?: string }>(
      this.repoUrl(`/git/blobs/${encodeURIComponent(blobSha)}`)
    );
    if (typeof data?.content !== 'string') {
      throw new GitHubApiError(502, 'Repository blob content could not be read.');
    }
    return data.encoding === 'base64' ? base64ToUtf8(data.content) : data.content;
  }

  async readRepoSnapshot(): Promise<RepoSnapshot> {
    const headSha = await this.getHeadSha();
    const { data: commit } = await this.requestJson<{ tree?: { sha?: string } }>(
      this.repoUrl(`/git/commits/${headSha}`)
    );
    const treeSha = commit?.tree?.sha;
    if (typeof treeSha !== 'string' || !treeSha) {
      throw new GitHubApiError(502, 'Repository commit tree could not be resolved.');
    }

    const { data: treeResp } = await this.requestJson<{ tree?: TreeEntry[]; truncated?: boolean }>(
      this.repoUrl(`/git/trees/${treeSha}?recursive=1`)
    );
    if (treeResp?.truncated) {
      throw new GitHubApiError(502, 'Repository tree listing was truncated.');
    }

    const entries = Array.isArray(treeResp?.tree) ? treeResp.tree : [];
    const blobByPath = new Map<string, string>();
    const imageFiles: string[] = [];
    const guideEntries: Array<{ slug: string; path: string; sha: string }> = [];
    const comparisonEntries: Array<{ slug: string; path: string; sha: string }> = [];

    for (const item of entries) {
      if (item.type !== 'blob') continue;
      if (ALLOWED_STATIC_PATHS.has(item.path)) {
        blobByPath.set(item.path, item.sha);
      } else if (ALLOWED_IMAGE_PATH_RE.test(item.path)) {
        blobByPath.set(item.path, item.sha);
        imageFiles.push(item.path.slice('src/assets/products/'.length));
      } else if (ALLOWED_GUIDE_PATH_RE.test(item.path)) {
        blobByPath.set(item.path, item.sha);
        guideEntries.push({
          slug: item.path.slice('src/content/guides/'.length, -3),
          path: item.path,
          sha: item.sha,
        });
      } else if (ALLOWED_COMPARISON_PATH_RE.test(item.path)) {
        blobByPath.set(item.path, item.sha);
        comparisonEntries.push({
          slug: item.path.slice('src/content/comparisons/'.length, -3),
          path: item.path,
          sha: item.sha,
        });
      }
    }

    for (const requiredPath of ALLOWED_STATIC_PATHS) {
      if (!blobByPath.has(requiredPath)) {
        throw new GitHubApiError(502, `Required repository file "${requiredPath}" is missing.`);
      }
    }

    const [productsRaw, categoriesRaw, storesRaw, budgetsRaw, guides, comparisons] =
      await Promise.all([
        this.readBlobUtf8(blobByPath.get('src/data/products.json')!),
        this.readBlobUtf8(blobByPath.get('src/data/categories.json')!),
        this.readBlobUtf8(blobByPath.get('src/data/stores.json')!),
        this.readBlobUtf8(blobByPath.get('src/data/budgets.json')!),
        Promise.all(
          guideEntries.map(async (g) => ({
            ...g,
            content: await this.readBlobUtf8(g.sha),
          }))
        ),
        Promise.all(
          comparisonEntries.map(async (c) => ({
            ...c,
            content: await this.readBlobUtf8(c.sha),
          }))
        ),
      ]);

    const fileShas: Record<string, string> = {};
    for (const [k, v] of blobByPath.entries()) {
      fileShas[k] = v;
    }

    return {
      headSha,
      treeSha,
      fileShas,
      productsRaw,
      categoriesRaw,
      storesRaw,
      budgetsRaw,
      imageFiles: imageFiles.sort(),
      guides: guides.sort((a, b) => a.slug.localeCompare(b.slug)),
      comparisons: comparisons.sort((a, b) => a.slug.localeCompare(b.slug)),
    };
  }

  /**
   * Create an atomic multi-file commit through the Git Data API and fast-forward
   * the branch reference (`force: false`). Rejects stale `expectedHeadSha` or
   * concurrent branch updates with `ConflictError` (HTTP 409).
   */
  async commitAtomicChanges(params: {
    expectedHeadSha: string;
    message: string;
    authorEmail: string;
    files: RepoFileChange[];
  }): Promise<AtomicCommitResult> {
    if (!/^[0-9a-f]{40}$/i.test(params.expectedHeadSha)) {
      throw new GitHubApiError(400, 'expectedHeadSha must be a 40-character hexadecimal Git SHA.');
    }
    if (!params.files.length) {
      throw new GitHubApiError(400, 'At least one file change is required to create a commit.');
    }

    for (const f of params.files) {
      assertAllowedRepoPath(f.path);
    }

    // 1. Verify current HEAD matches expectedHeadSha before creating any objects
    const currentHeadSha = await this.getHeadSha();
    if (currentHeadSha !== params.expectedHeadSha) {
      throw new ConflictError(
        'Repository HEAD has changed since you loaded the catalog. Reload and retry.'
      );
    }

    // 2. Resolve base tree SHA
    const { data: baseCommit } = await this.requestJson<{ tree?: { sha?: string } }>(
      this.repoUrl(`/git/commits/${currentHeadSha}`)
    );
    const baseTreeSha = baseCommit?.tree?.sha;
    if (typeof baseTreeSha !== 'string' || !baseTreeSha) {
      throw new GitHubApiError(502, 'Could not resolve base tree for commit.');
    }

    // 3. Create blobs for added/updated files
    const treeUpdates: Array<{ path: string; mode: '100644'; type: 'blob'; sha: string | null }> =
      [];
    const committedPaths: string[] = [];
    const deletedPaths: string[] = [];

    for (const file of params.files) {
      if (file.delete) {
        treeUpdates.push({ path: file.path, mode: '100644', type: 'blob', sha: null });
        deletedPaths.push(file.path);
        continue;
      }

      const isBinary = file.content instanceof Uint8Array;
      const blobPayload = isBinary
        ? { content: bytesToBase64(file.content as Uint8Array), encoding: 'base64' }
        : { content: String(file.content ?? ''), encoding: 'utf-8' };

      const { data: blob } = await this.requestJson<{ sha?: string }>(
        this.repoUrl('/git/blobs'),
        { method: 'POST', body: blobPayload }
      );
      if (typeof blob?.sha !== 'string' || !blob.sha) {
        throw new GitHubApiError(502, 'Failed to create repository blob.');
      }

      treeUpdates.push({ path: file.path, mode: '100644', type: 'blob', sha: blob.sha });
      committedPaths.push(file.path);
    }

    // 4. Create atomic tree
    const { data: newTree } = await this.requestJson<{ sha?: string }>(
      this.repoUrl('/git/trees'),
      {
        method: 'POST',
        body: { base_tree: baseTreeSha, tree: treeUpdates },
      }
    );
    if (typeof newTree?.sha !== 'string' || !newTree.sha) {
      throw new GitHubApiError(502, 'Failed to create repository tree.');
    }

    // 5. Create commit parented to currentHeadSha
    const { data: newCommit } = await this.requestJson<{ sha?: string }>(
      this.repoUrl('/git/commits'),
      {
        method: 'POST',
        body: {
          message: params.message,
          tree: newTree.sha,
          parents: [currentHeadSha],
          author: {
            name: 'The Daily Edition Admin',
            email: params.authorEmail,
            date: new Date().toISOString(),
          },
        },
      }
    );
    if (typeof newCommit?.sha !== 'string' || !newCommit.sha) {
      throw new GitHubApiError(502, 'Failed to create repository commit.');
    }

    // 6. Fast-forward update branch ref (NEVER force-push)
    const branch = encodeURIComponent(this.config.githubBranch);
    try {
      await this.requestJson(this.repoUrl(`/git/refs/heads/${branch}`), {
        method: 'PATCH',
        body: { sha: newCommit.sha, force: false },
      });
    } catch (err) {
      if (err instanceof GitHubApiError && (err.status === 409 || err.status === 422)) {
        throw new ConflictError(
          'A concurrent commit updated the branch before your save completed. Reload and retry.'
        );
      }
      throw err;
    }

    return {
      previousHeadSha: currentHeadSha,
      commitSha: newCommit.sha,
      treeSha: newTree.sha,
      committedPaths,
      deletedPaths,
    };
  }
}
