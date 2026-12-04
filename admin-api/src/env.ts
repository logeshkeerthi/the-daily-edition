export interface AdminApiEnv {
  API_VERSION?: string;
  ACCESS_TEAM_DOMAIN?: string;
  ACCESS_AUD?: string;
  ADMIN_EMAIL_ALLOWLIST?: string;
  ADMIN_ORIGIN?: string;
  GITHUB_REPO_OWNER?: string;
  GITHUB_REPO_NAME?: string;
  GITHUB_BRANCH?: string;
  GITHUB_APP_ID?: string;
  GITHUB_INSTALLATION_ID?: string;
  GITHUB_APP_PRIVATE_KEY?: string;
  /** Optional override for GitHub REST API base URL (used only in isolated tests). */
  GITHUB_API_BASE_URL?: string;
}

export interface ResolvedConfig {
  apiVersion: string;
  accessTeamDomain: string;
  accessAud: string;
  allowedEmails: Set<string>;
  allowedOrigins: Set<string>;
  githubOwner: string;
  githubRepo: string;
  githubBranch: string;
  githubAppId: string;
  githubInstallationId: string;
  githubPrivateKeyPem: string;
  githubApiBaseUrl: string;
}

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigError';
  }
}

function requireNonEmpty(value: string | undefined, name: string): string {
  const trimmed = (value ?? '').trim();
  if (!trimmed) {
    throw new ConfigError(`Required configuration "${name}" is not configured.`);
  }
  return trimmed;
}

function normalizeOrigin(raw: string, name: string): string {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new ConfigError(`Configuration "${name}" must be a valid https:// origin.`);
  }
  if (parsed.protocol !== 'https:' && parsed.hostname !== '127.0.0.1' && parsed.hostname !== 'localhost') {
    throw new ConfigError(`Configuration "${name}" must use https://.`);
  }
  return parsed.origin;
}

/**
 * Strictly validate required Worker configuration. Fails closed if any
 * authentication, origin allowlist, or GitHub App setting is missing.
 */
export function resolveConfig(env: AdminApiEnv): ResolvedConfig {
  const accessTeamDomain = normalizeOrigin(
    requireNonEmpty(env.ACCESS_TEAM_DOMAIN, 'ACCESS_TEAM_DOMAIN'),
    'ACCESS_TEAM_DOMAIN'
  );
  const accessAud = requireNonEmpty(env.ACCESS_AUD, 'ACCESS_AUD');

  const rawEmails = requireNonEmpty(env.ADMIN_EMAIL_ALLOWLIST, 'ADMIN_EMAIL_ALLOWLIST');
  const allowedEmails = new Set(
    rawEmails
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter((e) => e.includes('@'))
  );
  if (allowedEmails.size === 0) {
    throw new ConfigError('ADMIN_EMAIL_ALLOWLIST must contain at least one valid email address.');
  }

  const rawOrigins = requireNonEmpty(env.ADMIN_ORIGIN, 'ADMIN_ORIGIN');
  const allowedOrigins = new Set<string>();
  for (const entry of rawOrigins.split(',')) {
    const trimmed = entry.trim();
    if (!trimmed) continue;
    if (trimmed === '*') {
      throw new ConfigError('ADMIN_ORIGIN must never contain wildcard "*".');
    }
    allowedOrigins.add(normalizeOrigin(trimmed, 'ADMIN_ORIGIN'));
  }
  if (allowedOrigins.size === 0) {
    throw new ConfigError('ADMIN_ORIGIN must specify at least one explicit origin.');
  }

  const githubOwner = requireNonEmpty(env.GITHUB_REPO_OWNER, 'GITHUB_REPO_OWNER');
  const githubRepo = requireNonEmpty(env.GITHUB_REPO_NAME, 'GITHUB_REPO_NAME');
  const githubBranch = (env.GITHUB_BRANCH ?? 'main').trim() || 'main';
  const githubAppId = requireNonEmpty(env.GITHUB_APP_ID, 'GITHUB_APP_ID');
  const githubInstallationId = requireNonEmpty(env.GITHUB_INSTALLATION_ID, 'GITHUB_INSTALLATION_ID');
  const githubPrivateKeyPem = requireNonEmpty(env.GITHUB_APP_PRIVATE_KEY, 'GITHUB_APP_PRIVATE_KEY');

  const githubApiBaseUrl = (env.GITHUB_API_BASE_URL ?? 'https://api.github.com')
    .trim()
    .replace(/\/+$/, '');

  return {
    apiVersion: (env.API_VERSION ?? '0.1.0').trim() || '0.1.0',
    accessTeamDomain,
    accessAud,
    allowedEmails,
    allowedOrigins,
    githubOwner,
    githubRepo,
    githubBranch,
    githubAppId,
    githubInstallationId,
    githubPrivateKeyPem,
    githubApiBaseUrl,
  };
}
