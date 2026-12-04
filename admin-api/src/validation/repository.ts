import yaml from 'js-yaml';
import { z } from 'zod';
import { validateCatalogData } from '../../../src/lib/validation.ts';
import { createEditorialValidator, type RawEditorialFile } from '../../../src/lib/editorial-core.ts';
import { validateTaxonomyArrays } from '../../../src/lib/taxonomy-validation.ts';
import type { Category, ProductRecord, Store, ValidationIssue } from '../../../src/lib/types.ts';
import type { RepoSnapshot } from '../github/client.ts';

const validateEditorialData = createEditorialValidator(z);

export interface ProposedRepositoryState {
  products: unknown;
  categories: unknown;
  stores: unknown;
  budgets: unknown;
  availableImages: string[];
  guides: RawEditorialFile[];
  comparisons: RawEditorialFile[];
}

export interface FullValidationReport {
  valid: boolean;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
  summary: {
    products: ReturnType<typeof validateCatalogData>['summary'];
    editorial: ReturnType<typeof validateEditorialData>['summary'];
    imagesOnDisk: number;
    categories: number;
    stores: number;
    budgets: number;
  };
}

export function parseEditorialMarkdown(
  slug: string,
  filePath: string,
  rawMarkdown: string
): RawEditorialFile {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(rawMarkdown);
  if (!match) {
    return {
      slug,
      filePath,
      frontmatter: null,
      parseError: 'Missing YAML frontmatter block delimited by ---.',
    };
  }
  try {
    const parsed = yaml.load(match[1], { schema: yaml.JSON_SCHEMA });
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {
        slug,
        filePath,
        frontmatter: null,
        parseError: 'Frontmatter must be a YAML mapping/object.',
      };
    }
    return { slug, filePath, frontmatter: parsed };
  } catch (err) {
    return {
      slug,
      filePath,
      frontmatter: null,
      parseError: `Invalid YAML frontmatter: ${err instanceof Error ? err.message : 'parse error'}`,
    };
  }
}

export function snapshotToProposedState(snapshot: RepoSnapshot): ProposedRepositoryState {
  return {
    products: JSON.parse(snapshot.productsRaw),
    categories: JSON.parse(snapshot.categoriesRaw),
    stores: JSON.parse(snapshot.storesRaw),
    budgets: JSON.parse(snapshot.budgetsRaw),
    availableImages: [...snapshot.imageFiles],
    guides: snapshot.guides.map((g) => parseEditorialMarkdown(g.slug, g.path, g.content)),
    comparisons: snapshot.comparisons.map((c) => parseEditorialMarkdown(c.slug, c.path, c.content)),
  };
}

/**
 * Validate a complete proposed repository state using the exact shared Session 3F rules:
 *  - src/lib/taxonomy-validation.ts
 *  - src/lib/validation.ts
 *  - src/lib/editorial-core.ts
 */
export function validateProposedRepositoryState(
  state: ProposedRepositoryState,
  referenceDate?: Date
): FullValidationReport {
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];

  errors.push(...validateTaxonomyArrays(state.categories, state.stores, state.budgets));

  const safeCategories = Array.isArray(state.categories) ? (state.categories as Category[]) : [];
  const safeStores = Array.isArray(state.stores) ? (state.stores as Store[]) : [];
  const safeProducts = Array.isArray(state.products) ? (state.products as ProductRecord[]) : [];

  const catalogResult = validateCatalogData(state.products, {
    categories: safeCategories,
    stores: safeStores,
    availableImages: state.availableImages,
    guideSlugs: state.guides.map((g) => g.slug),
    comparisonSlugs: state.comparisons.map((c) => c.slug),
    referenceDate,
  });

  errors.push(...catalogResult.errors);
  warnings.push(...catalogResult.warnings);

  const editorialResult = validateEditorialData({
    guides: state.guides,
    comparisons: state.comparisons,
    products: safeProducts,
    categories: safeCategories,
    referenceDate,
  });

  errors.push(...editorialResult.errors);
  warnings.push(...editorialResult.warnings);

  // Mirror scripts/validate.mjs warning for published products referencing draft/sample editorial
  const guidePublicMap = new Map(
    state.guides.map((g) => {
      const fm = g.frontmatter as Record<string, unknown> | null;
      return [g.slug, fm?.status === 'published' && fm?.sampleData !== true];
    })
  );
  const cmpPublicMap = new Map(
    state.comparisons.map((c) => {
      const fm = c.frontmatter as Record<string, unknown> | null;
      return [c.slug, fm?.status === 'published' && fm?.sampleData !== true];
    })
  );

  for (const p of safeProducts) {
    if (!p || p.status !== 'published' || p.sampleData === true || p.archived === true) continue;
    if (Array.isArray(p.relatedGuides)) {
      for (const gSlug of p.relatedGuides) {
        if (guidePublicMap.has(gSlug) && !guidePublicMap.get(gSlug)) {
          warnings.push({
            level: 'warning',
            code: 'PUBLISHED_PRODUCT_NONPUBLIC_GUIDE',
            productId: p.id,
            slug: p.slug,
            field: 'relatedGuides',
            message: `Published product references non-public guide "${gSlug}" (will be hidden on public pages).`,
          });
        }
      }
    }
    if (Array.isArray(p.relatedComparisons)) {
      for (const cSlug of p.relatedComparisons) {
        if (cmpPublicMap.has(cSlug) && !cmpPublicMap.get(cSlug)) {
          warnings.push({
            level: 'warning',
            code: 'PUBLISHED_PRODUCT_NONPUBLIC_COMPARISON',
            productId: p.id,
            slug: p.slug,
            field: 'relatedComparisons',
            message: `Published product references non-public comparison "${cSlug}" (will be hidden on public pages).`,
          });
        }
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    summary: {
      products: catalogResult.summary,
      editorial: editorialResult.summary,
      imagesOnDisk: state.availableImages.length,
      categories: safeCategories.length,
      stores: safeStores.length,
      budgets: Array.isArray(state.budgets) ? state.budgets.length : 0,
    },
  };
}
