import type { ProductRecord } from '../../../src/lib/types.ts';
import type { VerifiedAdminIdentity } from '../auth/access.ts';
import { ConflictError, type GitHubRepoClient } from '../github/client.ts';
import { BadRequestError, readBoundedJson } from '../security/body.ts';
import { jsonResponse } from '../security/cors.ts';
import {
  snapshotToProposedState,
  validateProposedRepositoryState,
} from '../validation/repository.ts';

const MAX_PRODUCT_BODY_BYTES = 256 * 1024; // 256 KB
const SHA_RE = /^[0-9a-f]{40}$/i;

interface ProductMutationBody {
  expectedHeadSha?: unknown;
  mode?: 'create' | 'update';
  product?: Record<string, unknown>;
  commitMessage?: unknown;
}

function todayUtcIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function generateNextProductId(existing: ProductRecord[]): string {
  let maxNum = 0;
  for (const p of existing) {
    const m = /^prd_(\d+)$/.exec(p.id ?? '');
    if (m) {
      const n = Number(m[1]);
      if (n > maxNum) maxNum = n;
    }
  }
  return `prd_${String(maxNum + 1).padStart(4, '0')}`;
}

export function buildNewProductDefaults(
  raw: Record<string, unknown>,
  existingProducts: ProductRecord[]
): ProductRecord {
  const id =
    typeof raw.id === 'string' && raw.id.trim()
      ? raw.id.trim()
      : generateNextProductId(existingProducts);

  return {
    ...(raw as unknown as ProductRecord),
    id,
    status: (raw.status as ProductRecord['status']) ?? 'draft',
    sampleData: raw.sampleData === undefined ? false : (raw.sampleData as boolean),
    indexable: raw.indexable === undefined ? false : (raw.indexable as boolean),
    featured: raw.featured === undefined ? false : (raw.featured as boolean),
    expired: raw.expired === undefined ? false : (raw.expired as boolean),
    archived: raw.archived === undefined ? false : (raw.archived as boolean),
    sponsored: raw.sponsored === undefined ? false : (raw.sponsored as boolean),
    placements: raw.placements === undefined ? [] : (raw.placements as ProductRecord['placements']),
    badge: raw.badge === undefined ? null : (raw.badge as ProductRecord['badge']),
    originalPrice:
      raw.originalPrice === undefined ? null : (raw.originalPrice as number | null),
    shortNote: raw.shortNote === undefined ? '' : (raw.shortNote as string),
    updatedAt:
      typeof raw.updatedAt === 'string' && raw.updatedAt.trim()
        ? raw.updatedAt.trim()
        : todayUtcIso(),
  };
}

/**
 * POST /api/products
 * Creates or updates a product record in src/data/products.json with:
 *  - mandatory expectedHeadSha concurrency check (409 on stale HEAD)
 *  - safe defaults for new products (status: draft, sampleData: false, indexable: false)
 *  - strict sample-data protection (sample records can never be published)
 *  - full shared repository validation before committing atomically to GitHub
 */
export async function handleUpsertProduct(
  request: Request,
  github: GitHubRepoClient,
  identity: VerifiedAdminIdentity,
  allowedOrigin: string | null
): Promise<Response> {
  const body = await readBoundedJson<ProductMutationBody>(request, MAX_PRODUCT_BODY_BYTES);
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new BadRequestError('INVALID_BODY', 'Request body must be a JSON object.');
  }

  const expectedHeadSha = typeof body.expectedHeadSha === 'string' ? body.expectedHeadSha.trim() : '';
  if (!SHA_RE.test(expectedHeadSha)) {
    throw new BadRequestError(
      'MISSING_EXPECTED_HEAD_SHA',
      'expectedHeadSha is required and must be a 40-character hexadecimal Git SHA.'
    );
  }

  if (!body.product || typeof body.product !== 'object' || Array.isArray(body.product)) {
    throw new BadRequestError('MISSING_PRODUCT', 'product object is required.');
  }

  const snapshot = await github.readRepoSnapshot();
  if (snapshot.headSha !== expectedHeadSha) {
    throw new ConflictError(
      'Repository HEAD has changed since you loaded the catalog. Reload and retry.'
    );
  }

  const state = snapshotToProposedState(snapshot);
  const existingProducts = Array.isArray(state.products)
    ? ([...(state.products as ProductRecord[])] as ProductRecord[])
    : [];

  const incoming = body.product;
  const incomingId = typeof incoming.id === 'string' ? incoming.id.trim() : '';
  const existingIdx = incomingId ? existingProducts.findIndex((p) => p.id === incomingId) : -1;

  if (body.mode === 'create' && existingIdx !== -1) {
    throw new BadRequestError('PRODUCT_ALREADY_EXISTS', `Product id "${incomingId}" already exists.`);
  }
  if (body.mode === 'update' && existingIdx === -1) {
    throw new BadRequestError('PRODUCT_NOT_FOUND', `Product id "${incomingId || '(missing)'}" was not found.`);
  }

  let savedProduct: ProductRecord;
  let actionLabel: 'create' | 'update';

  if (existingIdx === -1) {
    actionLabel = 'create';
    savedProduct = buildNewProductDefaults(incoming, existingProducts);
    existingProducts.push(savedProduct);
  } else {
    actionLabel = 'update';
    const current = existingProducts[existingIdx];
    const merged: ProductRecord = {
      ...current,
      ...(incoming as Partial<ProductRecord>),
      id: current.id, // ID is immutable on update
      updatedAt:
        typeof incoming.updatedAt === 'string' && incoming.updatedAt.trim()
          ? incoming.updatedAt.trim()
          : todayUtcIso(),
    };

    // Never allow a sample record to be silently unflagged and published in one step
    if (current.sampleData === true && merged.status === 'published') {
      return jsonResponse(
        {
          valid: false,
          error: {
            code: 'SAMPLE_DATA_PUBLISHED',
            message: 'Demonstration records (sampleData: true) cannot be published.',
          },
          errors: [
            {
              level: 'error',
              code: 'SAMPLE_DATA_PUBLISHED',
              productId: current.id,
              slug: merged.slug,
              field: 'status',
              message:
                'Demonstration products (sampleData: true) cannot be published; status must remain "draft".',
            },
          ],
          warnings: [],
        },
        422,
        allowedOrigin
      );
    }

    savedProduct = merged;
    existingProducts[existingIdx] = savedProduct;
  }

  state.products = existingProducts;
  const report = validateProposedRepositoryState(state);

  if (!report.valid) {
    return jsonResponse(
      {
        valid: false,
        error: {
          code: 'VALIDATION_FAILED',
          message: 'Proposed catalog change failed validation. Nothing was committed.',
        },
        errors: report.errors,
        warnings: report.warnings,
      },
      422,
      allowedOrigin
    );
  }

  const serialized = `${JSON.stringify(existingProducts, null, 2)}\n`;
  const customMsg =
    typeof body.commitMessage === 'string' && body.commitMessage.trim()
      ? body.commitMessage.trim().slice(0, 120)
      : `admin: ${actionLabel} product ${savedProduct.id} (${savedProduct.slug})`;

  const commit = await github.commitAtomicChanges({
    expectedHeadSha,
    message: customMsg,
    authorEmail: identity.email,
    files: [{ path: 'src/data/products.json', content: serialized }],
  });

  return jsonResponse(
    {
      action: actionLabel,
      product: savedProduct,
      headSha: commit.commitSha,
      previousHeadSha: commit.previousHeadSha,
      committedPaths: commit.committedPaths,
      warnings: report.warnings,
    },
    actionLabel === 'create' ? 201 : 200,
    allowedOrigin
  );
}
