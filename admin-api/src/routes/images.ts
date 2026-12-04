import type { ProductRecord } from '../../../src/lib/types.ts';
import type { VerifiedAdminIdentity } from '../auth/access.ts';
import { ConflictError, type GitHubRepoClient, type RepoFileChange } from '../github/client.ts';
import { BadRequestError, readBoundedBodyBytes } from '../security/body.ts';
import { jsonResponse } from '../security/cors.ts';
import {
  buildSafeProductImagePath,
  MAX_IMAGE_BYTES,
  validateAndSanitizeImage,
} from '../security/image.ts';
import {
  snapshotToProposedState,
  validateProposedRepositoryState,
} from '../validation/repository.ts';
import { buildNewProductDefaults } from './products.ts';

// Allow small multipart form fields + boundaries on top of the strict 2 MB image ceiling
const MAX_MULTIPART_ENVELOPE_BYTES = MAX_IMAGE_BYTES + 256 * 1024;
const SHA_RE = /^[0-9a-f]{40}$/i;

function todayUtcIso(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * POST /api/images
 * Accepts multipart/form-data:
 *  - expectedHeadSha: 40-char Git SHA (required)
 *  - productSlug (or productId): identifies target product record (required unless `product` JSON provided)
 *  - file: image binary (JPEG, PNG, WebP, or AVIF; <= 2 MB; >= 400x400)
 *  - product (optional JSON string): create or update the associated product atomically with the image
 *  - imageAlt (optional string): update product imageAlt text alongside the upload
 *
 * Streams request body with strict byte cap BEFORE buffering, verifies actual binary
 * signature & dimensions, strips EXIF/PNG metadata, sanitizes filename to `<slug>.<ext>`,
 * validates the complete proposed repository state, and commits image + products.json
 * (+ orphaned old image deletion if format changed) in a single atomic Git commit.
 */
export async function handleUploadImage(
  request: Request,
  github: GitHubRepoClient,
  identity: VerifiedAdminIdentity,
  allowedOrigin: string | null
): Promise<Response> {
  const contentType = request.headers.get('Content-Type') ?? '';
  if (!contentType.toLowerCase().includes('multipart/form-data')) {
    throw new BadRequestError('UNSUPPORTED_MEDIA_TYPE', 'Content-Type must be multipart/form-data.');
  }

  // Stream with strict hard cap BEFORE buffering into FormData
  const rawBody = await readBoundedBodyBytes(request, MAX_MULTIPART_ENVELOPE_BYTES);

  let form: FormData;
  try {
    form = await new Response(rawBody, {
      headers: { 'Content-Type': contentType },
    }).formData();
  } catch {
    throw new BadRequestError('INVALID_MULTIPART', 'Failed to parse multipart/form-data payload.');
  }

  const expectedHeadSha = String(form.get('expectedHeadSha') ?? '').trim();
  if (!SHA_RE.test(expectedHeadSha)) {
    throw new BadRequestError(
      'MISSING_EXPECTED_HEAD_SHA',
      'expectedHeadSha is required and must be a 40-character hexadecimal Git SHA.'
    );
  }

  const fileEntry = form.get('file');
  if (!fileEntry || typeof fileEntry === 'string') {
    throw new BadRequestError('MISSING_IMAGE_FILE', 'Image file field "file" is required.');
  }

  const imageBytes = new Uint8Array(await fileEntry.arrayBuffer());
  const validated = validateAndSanitizeImage(imageBytes);

  const rawProductJson = form.get('product');
  let inlineProduct: Record<string, unknown> | null = null;
  if (typeof rawProductJson === 'string' && rawProductJson.trim()) {
    try {
      const parsed = JSON.parse(rawProductJson);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Not an object');
      }
      inlineProduct = parsed as Record<string, unknown>;
    } catch {
      throw new BadRequestError('INVALID_PRODUCT_JSON', 'Optional "product" field must be valid JSON.');
    }
  }

  const requestedSlug = String(form.get('productSlug') ?? inlineProduct?.slug ?? '').trim();
  const requestedId = String(form.get('productId') ?? inlineProduct?.id ?? '').trim();
  const requestedAlt = form.get('imageAlt');

  const snapshot = await github.readRepoSnapshot();
  if (snapshot.headSha !== expectedHeadSha) {
    throw new ConflictError(
      'Repository HEAD has changed since you loaded the catalog. Reload and retry.'
    );
  }

  const state = snapshotToProposedState(snapshot);
  const products = Array.isArray(state.products)
    ? ([...(state.products as ProductRecord[])] as ProductRecord[])
    : [];

  let targetIdx = -1;
  if (requestedId) {
    targetIdx = products.findIndex((p) => p.id === requestedId);
  } else if (requestedSlug) {
    targetIdx = products.findIndex((p) => p.slug === requestedSlug);
  }

  if (targetIdx === -1 && !inlineProduct) {
    throw new BadRequestError(
      'UNREFERENCED_IMAGE',
      'Uploaded image must reference an existing product (productId/productSlug) or include a new product record.'
    );
  }

  const resolvedSlug =
    targetIdx !== -1
      ? products[targetIdx].slug
      : requestedSlug;

  // Deterministic, traversal-proof filename from validated product slug + detected format
  const { filename, repoPath } = buildSafeProductImagePath(resolvedSlug, validated.extension);

  let previousImageFilename: string | null = null;
  let updatedProduct: ProductRecord;

  if (targetIdx !== -1) {
    const current = products[targetIdx];
    previousImageFilename = current.image || null;

    const merged: ProductRecord = {
      ...current,
      ...(inlineProduct ? (inlineProduct as Partial<ProductRecord>) : {}),
      id: current.id,
      image: filename,
      ...(typeof requestedAlt === 'string' && requestedAlt.trim()
        ? { imageAlt: requestedAlt.trim() }
        : {}),
      updatedAt: todayUtcIso(),
    };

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

    updatedProduct = merged;
    products[targetIdx] = updatedProduct;
  } else {
    updatedProduct = buildNewProductDefaults(
      {
        ...inlineProduct!,
        slug: resolvedSlug,
        image: filename,
        ...(typeof requestedAlt === 'string' && requestedAlt.trim()
          ? { imageAlt: requestedAlt.trim() }
          : {}),
      },
      products
    );
    products.push(updatedProduct);
  }

  // Delete replaced image file only if extension changed and no other product references it
  let orphanPathToDelete: string | null = null;
  if (previousImageFilename && previousImageFilename !== filename) {
    const stillReferenced = products.some((p) => p.image === previousImageFilename);
    if (!stillReferenced && state.availableImages.includes(previousImageFilename)) {
      orphanPathToDelete = `src/assets/products/${previousImageFilename}`;
    }
  }

  const nextImageSet = new Set(state.availableImages);
  nextImageSet.add(filename);
  if (orphanPathToDelete && previousImageFilename) {
    nextImageSet.delete(previousImageFilename);
  }

  state.products = products;
  state.availableImages = Array.from(nextImageSet).sort();

  const report = validateProposedRepositoryState(state);
  if (!report.valid) {
    return jsonResponse(
      {
        valid: false,
        error: {
          code: 'VALIDATION_FAILED',
          message: 'Image upload and catalog update failed validation. Nothing was committed.',
        },
        errors: report.errors,
        warnings: report.warnings,
      },
      422,
      allowedOrigin
    );
  }

  const changes: RepoFileChange[] = [
    { path: repoPath, content: validated.bytes },
    { path: 'src/data/products.json', content: `${JSON.stringify(products, null, 2)}\n` },
  ];
  if (orphanPathToDelete) {
    changes.push({ path: orphanPathToDelete, delete: true });
  }

  const commit = await github.commitAtomicChanges({
    expectedHeadSha,
    message: `admin: upload image ${filename} for ${updatedProduct.id} (${updatedProduct.slug})`,
    authorEmail: identity.email,
    files: changes,
  });

  return jsonResponse(
    {
      image: {
        filename,
        repoPath,
        format: validated.format,
        mimeType: validated.mimeType,
        width: validated.width,
        height: validated.height,
        bytes: validated.bytes.byteLength,
        metadataStripped: validated.metadataStripped,
        metadataNote: validated.metadataNote,
      },
      product: updatedProduct,
      headSha: commit.commitSha,
      previousHeadSha: commit.previousHeadSha,
      committedPaths: commit.committedPaths,
      deletedPaths: commit.deletedPaths,
      warnings: report.warnings,
    },
    201,
    allowedOrigin
  );
}
