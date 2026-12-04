import { getDaysSinceDate, isValidIsoDate } from './format.ts';
import type { Category, ProductRecord, ValidationIssue } from './types.ts';

/**
 * Runtime-agnostic editorial Zod schema factory and validator.
 *
 * - Zero dependency on `astro:content`, `astro/zod`, or Node.js APIs.
 * - Reused identically by:
 *   1. Astro Content Collections (`src/content.config.ts` via `src/lib/editorial-schema.ts`)
 *   2. Repository CLI validator (`scripts/validate.mjs`)
 *   3. Cloudflare Worker private Admin API (`admin-api/`)
 */

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export interface RawEditorialFile {
  slug: string;
  filePath: string;
  frontmatter: unknown;
  parseError?: string;
}

export interface EditorialValidationInput {
  guides: RawEditorialFile[];
  comparisons: RawEditorialFile[];
  products: ProductRecord[];
  categories: Category[];
  referenceDate?: Date;
}

export interface EditorialValidationResult {
  valid: boolean;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
  summary: {
    guidesTotal: number;
    guidesPublished: number;
    guidesDraft: number;
    guidesSample: number;
    comparisonsTotal: number;
    comparisonsPublished: number;
    comparisonsDraft: number;
    comparisonsSample: number;
  };
}

export interface GuideFrontmatterLike {
  title: string;
  description: string;
  deck: string;
  category: string;
  author?: string;
  reviewer?: string;
  publishedAt: string;
  updatedAt: string;
  status: 'draft' | 'published';
  sampleData: boolean;
  quickPicks: Array<{ product: string; award: string; summary: string }>;
  picks: Array<{ product: string; rankLabel: string; rationale: string; bestFor?: string }>;
  faqs: Array<{ question: string; answer: string }>;
  relatedGuides: string[];
}

export interface ComparisonFrontmatterLike {
  title: string;
  description: string;
  deck: string;
  productA: string;
  productB: string;
  author?: string;
  reviewer?: string;
  publishedAt: string;
  updatedAt: string;
  status: 'draft' | 'published';
  sampleData: boolean;
  verdict: string;
  bestFor: { a: string; b: string };
  finalRecommendation: string;
  faqs: Array<{ question: string; answer: string }>;
  relatedGuides: string[];
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function createEditorialSchemas<Z extends Record<string, any>>(z: Z) {
  const isoDate = z
    .string()
    .regex(ISO_DATE_RE, 'Use YYYY-MM-DD')
    .refine((val: string) => isValidIsoDate(val), 'Must be a valid calendar date (YYYY-MM-DD)');

  const faqSchema = z.object({
    question: z.string().min(5),
    answer: z.string().min(10),
  });

  const guideFrontmatterSchema = z.object({
    title: z.string().min(8),
    description: z.string().min(40).max(200),
    deck: z.string().min(10),
    category: z.string(),
    author: z.string().optional(),
    reviewer: z.string().optional(),
    publishedAt: isoDate,
    updatedAt: isoDate,
    status: z.enum(['draft', 'published']).default('draft'),
    sampleData: z.boolean().default(false),
    quickPicks: z
      .array(z.object({ product: z.string(), award: z.string(), summary: z.string() }))
      .default([]),
    picks: z
      .array(
        z.object({
          product: z.string(),
          rankLabel: z.string(),
          rationale: z.string(),
          bestFor: z.string().optional(),
        })
      )
      .default([]),
    faqs: z.array(faqSchema).default([]),
    relatedGuides: z.array(z.string()).default([]),
  });

  const comparisonFrontmatterSchema = z.object({
    title: z.string().min(8),
    description: z.string().min(40).max(200),
    deck: z.string().min(10),
    productA: z.string(),
    productB: z.string(),
    author: z.string().optional(),
    reviewer: z.string().optional(),
    publishedAt: isoDate,
    updatedAt: isoDate,
    status: z.enum(['draft', 'published']).default('draft'),
    sampleData: z.boolean().default(false),
    verdict: z.string().min(20),
    bestFor: z.object({ a: z.string().min(10), b: z.string().min(10) }),
    finalRecommendation: z.string().min(20),
    faqs: z.array(faqSchema).default([]),
    relatedGuides: z.array(z.string()).default([]),
  });

  return {
    isoDate,
    faqSchema,
    guideFrontmatterSchema,
    comparisonFrontmatterSchema,
  };
}

function isEligiblePublicProduct(product: ProductRecord): boolean {
  return (
    product.status === 'published' &&
    product.sampleData !== true &&
    product.archived !== true
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function createEditorialValidator<Z extends Record<string, any>>(z: Z) {
  const { guideFrontmatterSchema, comparisonFrontmatterSchema } = createEditorialSchemas(z);

  return function validateEditorialData(input: EditorialValidationInput): EditorialValidationResult {
    const errors: ValidationIssue[] = [];
    const warnings: ValidationIssue[] = [];
    const refDate = input.referenceDate ?? new Date();

    const summary = {
      guidesTotal: input.guides.length,
      guidesPublished: 0,
      guidesDraft: 0,
      guidesSample: 0,
      comparisonsTotal: input.comparisons.length,
      comparisonsPublished: 0,
      comparisonsDraft: 0,
      comparisonsSample: 0,
    };

    const categorySlugs = new Set(input.categories.map((c) => c.slug));
    const productBySlug = new Map(input.products.map((p) => [p.slug, p]));
    const guideSlugSet = new Set(input.guides.map((g) => g.slug));

    const parsedGuides = new Map<string, GuideFrontmatterLike>();
    const seenGuideSlugs = new Set<string>();

    for (const entry of input.guides) {
      const ctx = { slug: entry.slug, productId: `guide:${entry.slug}` };
      const addErr = (code: string, field: string, message: string) =>
        errors.push({ level: 'error', code, ...ctx, field, message });
      const addWarn = (code: string, field: string, message: string) =>
        warnings.push({ level: 'warning', code, ...ctx, field, message });

      if (!SLUG_RE.test(entry.slug)) {
        addErr(
          'INVALID_GUIDE_SLUG',
          'slug',
          `Guide filename slug "${entry.slug}" must be lowercase kebab-case.`
        );
      } else if (seenGuideSlugs.has(entry.slug)) {
        addErr('DUPLICATE_GUIDE_SLUG', 'slug', `Duplicate guide slug "${entry.slug}".`);
      } else {
        seenGuideSlugs.add(entry.slug);
      }

      if (entry.parseError) {
        addErr('FRONTMATTER_PARSE_ERROR', 'frontmatter', `${entry.filePath}: ${entry.parseError}`);
        continue;
      }

      const parsed = guideFrontmatterSchema.safeParse(entry.frontmatter);
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          addErr(
            'INVALID_GUIDE_FRONTMATTER',
            issue.path.join('.') || 'frontmatter',
            `${entry.filePath}: ${issue.message}`
          );
        }
        continue;
      }

      const data = parsed.data as GuideFrontmatterLike;
      parsedGuides.set(entry.slug, data);

      if (data.sampleData) summary.guidesSample++;
      if (data.status === 'published') summary.guidesPublished++;
      else summary.guidesDraft++;

      if (data.sampleData && data.status === 'published') {
        addErr(
          'SAMPLE_GUIDE_PUBLISHED',
          'status',
          'Demonstration guides (sampleData: true) cannot be published; status must remain "draft".'
        );
      }

      const pubDays = getDaysSinceDate(data.publishedAt, refDate);
      if (pubDays !== null && pubDays < 0) {
        addErr(
          'FUTURE_PUBLISHED_AT',
          'publishedAt',
          `publishedAt "${data.publishedAt}" cannot be in the future.`
        );
      }
      const updDays = getDaysSinceDate(data.updatedAt, refDate);
      if (updDays !== null && updDays < 0) {
        addErr(
          'FUTURE_UPDATED_AT',
          'updatedAt',
          `updatedAt "${data.updatedAt}" cannot be in the future.`
        );
      }

      if (!categorySlugs.has(data.category)) {
        addErr(
          'INVALID_GUIDE_CATEGORY',
          'category',
          `Category "${data.category}" does not exist in categories.json.`
        );
      }

      const isPublished = data.status === 'published' && !data.sampleData;

      const checkProductRef = (productSlug: string, field: string) => {
        const product = productBySlug.get(productSlug);
        if (!product) {
          addErr(
            'UNKNOWN_EDITORIAL_PRODUCT',
            field,
            `Referenced product slug "${productSlug}" does not exist in products.json.`
          );
          return;
        }
        if (isPublished && !isEligiblePublicProduct(product)) {
          addErr(
            'PUBLISHED_GUIDE_NONPUBLIC_PRODUCT',
            field,
            `Published guide cannot reference non-public product "${productSlug}" (status=${product.status}, sampleData=${Boolean(product.sampleData)}, archived=${Boolean(product.archived)}).`
          );
        } else if (isPublished && product.expired) {
          addWarn(
            'PUBLISHED_GUIDE_EXPIRED_PRODUCT',
            field,
            `Published guide references expired product "${productSlug}".`
          );
        }
      };

      data.quickPicks.forEach((qp, i) => checkProductRef(qp.product, `quickPicks[${i}].product`));
      data.picks.forEach((pk, i) => checkProductRef(pk.product, `picks[${i}].product`));

      for (const relSlug of data.relatedGuides) {
        if (relSlug === entry.slug) {
          addErr('SELF_RELATED_GUIDE', 'relatedGuides', 'Guide cannot list itself in relatedGuides.');
        } else if (!guideSlugSet.has(relSlug)) {
          addErr(
            'INVALID_RELATED_GUIDE',
            'relatedGuides',
            `Referenced guide "${relSlug}" does not exist in src/content/guides/.`
          );
        }
      }
    }

    for (const [slug, data] of parsedGuides.entries()) {
      if (data.status !== 'published' || data.sampleData) continue;
      for (const relSlug of data.relatedGuides) {
        const target = parsedGuides.get(relSlug);
        if (target && (target.status !== 'published' || target.sampleData)) {
          warnings.push({
            level: 'warning',
            code: 'PUBLISHED_REFERENCES_DRAFT_GUIDE',
            productId: `guide:${slug}`,
            slug,
            field: 'relatedGuides',
            message: `Published guide references non-public guide "${relSlug}" (will be omitted on public pages).`,
          });
        }
      }
    }

    const seenComparisonSlugs = new Set<string>();

    for (const entry of input.comparisons) {
      const ctx = { slug: entry.slug, productId: `comparison:${entry.slug}` };
      const addErr = (code: string, field: string, message: string) =>
        errors.push({ level: 'error', code, ...ctx, field, message });
      const addWarn = (code: string, field: string, message: string) =>
        warnings.push({ level: 'warning', code, ...ctx, field, message });

      if (!SLUG_RE.test(entry.slug)) {
        addErr(
          'INVALID_COMPARISON_SLUG',
          'slug',
          `Comparison filename slug "${entry.slug}" must be lowercase kebab-case.`
        );
      } else if (seenComparisonSlugs.has(entry.slug)) {
        addErr('DUPLICATE_COMPARISON_SLUG', 'slug', `Duplicate comparison slug "${entry.slug}".`);
      } else {
        seenComparisonSlugs.add(entry.slug);
      }

      if (entry.parseError) {
        addErr('FRONTMATTER_PARSE_ERROR', 'frontmatter', `${entry.filePath}: ${entry.parseError}`);
        continue;
      }

      const parsed = comparisonFrontmatterSchema.safeParse(entry.frontmatter);
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          addErr(
            'INVALID_COMPARISON_FRONTMATTER',
            issue.path.join('.') || 'frontmatter',
            `${entry.filePath}: ${issue.message}`
          );
        }
        continue;
      }

      const data = parsed.data as ComparisonFrontmatterLike;

      if (data.sampleData) summary.comparisonsSample++;
      if (data.status === 'published') summary.comparisonsPublished++;
      else summary.comparisonsDraft++;

      if (data.sampleData && data.status === 'published') {
        addErr(
          'SAMPLE_COMPARISON_PUBLISHED',
          'status',
          'Demonstration comparisons (sampleData: true) cannot be published; status must remain "draft".'
        );
      }

      const pubDays = getDaysSinceDate(data.publishedAt, refDate);
      if (pubDays !== null && pubDays < 0) {
        addErr(
          'FUTURE_PUBLISHED_AT',
          'publishedAt',
          `publishedAt "${data.publishedAt}" cannot be in the future.`
        );
      }
      const updDays = getDaysSinceDate(data.updatedAt, refDate);
      if (updDays !== null && updDays < 0) {
        addErr(
          'FUTURE_UPDATED_AT',
          'updatedAt',
          `updatedAt "${data.updatedAt}" cannot be in the future.`
        );
      }

      if (data.productA === data.productB) {
        addErr(
          'DUPLICATE_COMPARISON_PRODUCTS',
          'productB',
          `Comparison cannot compare "${data.productA}" against itself.`
        );
      }

      const isPublished = data.status === 'published' && !data.sampleData;

      for (const [field, productSlug] of [
        ['productA', data.productA],
        ['productB', data.productB],
      ] as const) {
        const product = productBySlug.get(productSlug);
        if (!product) {
          addErr(
            'UNKNOWN_EDITORIAL_PRODUCT',
            field,
            `Referenced product slug "${productSlug}" does not exist in products.json.`
          );
        } else if (isPublished && !isEligiblePublicProduct(product)) {
          addErr(
            'PUBLISHED_COMPARISON_NONPUBLIC_PRODUCT',
            field,
            `Published comparison cannot reference non-public product "${productSlug}" (status=${product.status}, sampleData=${Boolean(product.sampleData)}, archived=${Boolean(product.archived)}).`
          );
        } else if (isPublished && product.expired) {
          addWarn(
            'PUBLISHED_COMPARISON_EXPIRED_PRODUCT',
            field,
            `Published comparison references expired product "${productSlug}".`
          );
        }
      }

      for (const relSlug of data.relatedGuides) {
        if (!guideSlugSet.has(relSlug)) {
          addErr(
            'INVALID_RELATED_GUIDE',
            'relatedGuides',
            `Referenced guide "${relSlug}" does not exist in src/content/guides/.`
          );
        } else if (isPublished) {
          const target = parsedGuides.get(relSlug);
          if (target && (target.status !== 'published' || target.sampleData)) {
            addWarn(
              'PUBLISHED_REFERENCES_DRAFT_GUIDE',
              'relatedGuides',
              `Published comparison references non-public guide "${relSlug}" (will be omitted on public pages).`
            );
          }
        }
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      summary,
    };
  };
}
