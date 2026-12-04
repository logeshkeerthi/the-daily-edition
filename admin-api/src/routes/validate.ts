import type { GitHubRepoClient } from '../github/client.ts';
import { readBoundedJson, BadRequestError } from '../security/body.ts';
import { jsonResponse } from '../security/cors.ts';
import {
  parseEditorialMarkdown,
  snapshotToProposedState,
  validateProposedRepositoryState,
} from '../validation/repository.ts';

const MAX_VALIDATE_BODY_BYTES = 512 * 1024; // 512 KB

interface ValidateRequestBody {
  products?: unknown;
  categories?: unknown;
  stores?: unknown;
  budgets?: unknown;
  additionalImages?: string[];
  removedImages?: string[];
  guides?: Array<{ slug: string; content: string }>;
  comparisons?: Array<{ slug: string; content: string }>;
}

/**
 * POST /api/validate
 * Overlays proposed repository changes onto the current GitHub snapshot and runs
 * the complete shared Session 3F validation ruleset without writing anything to GitHub.
 */
export async function handleValidate(
  request: Request,
  github: GitHubRepoClient,
  allowedOrigin: string | null
): Promise<Response> {
  const body = await readBoundedJson<ValidateRequestBody>(request, MAX_VALIDATE_BODY_BYTES);
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new BadRequestError('INVALID_BODY', 'Request body must be a JSON object.');
  }

  const snapshot = await github.readRepoSnapshot();
  const state = snapshotToProposedState(snapshot);

  if (body.products !== undefined) state.products = body.products;
  if (body.categories !== undefined) state.categories = body.categories;
  if (body.stores !== undefined) state.stores = body.stores;
  if (body.budgets !== undefined) state.budgets = body.budgets;

  if (Array.isArray(body.additionalImages)) {
    const set = new Set(state.availableImages);
    for (const img of body.additionalImages) {
      if (typeof img === 'string' && img.trim()) set.add(img.trim());
    }
    state.availableImages = Array.from(set).sort();
  }

  if (Array.isArray(body.removedImages)) {
    const removeSet = new Set(body.removedImages.filter((s): s is string => typeof s === 'string'));
    state.availableImages = state.availableImages.filter((img) => !removeSet.has(img));
  }

  if (Array.isArray(body.guides)) {
    const map = new Map(state.guides.map((g) => [g.slug, g]));
    for (const g of body.guides) {
      if (!g || typeof g.slug !== 'string' || typeof g.content !== 'string') {
        throw new BadRequestError('INVALID_GUIDE_PAYLOAD', 'Each guide must include string slug and content.');
      }
      map.set(
        g.slug,
        parseEditorialMarkdown(g.slug, `src/content/guides/${g.slug}.md`, g.content)
      );
    }
    state.guides = Array.from(map.values()).sort((a, b) => a.slug.localeCompare(b.slug));
  }

  if (Array.isArray(body.comparisons)) {
    const map = new Map(state.comparisons.map((c) => [c.slug, c]));
    for (const c of body.comparisons) {
      if (!c || typeof c.slug !== 'string' || typeof c.content !== 'string') {
        throw new BadRequestError(
          'INVALID_COMPARISON_PAYLOAD',
          'Each comparison must include string slug and content.'
        );
      }
      map.set(
        c.slug,
        parseEditorialMarkdown(c.slug, `src/content/comparisons/${c.slug}.md`, c.content)
      );
    }
    state.comparisons = Array.from(map.values()).sort((a, b) => a.slug.localeCompare(b.slug));
  }

  const report = validateProposedRepositoryState(state);

  return jsonResponse(
    {
      headSha: snapshot.headSha,
      valid: report.valid,
      errors: report.errors,
      warnings: report.warnings,
      summary: report.summary,
    },
    200,
    allowedOrigin
  );
}
