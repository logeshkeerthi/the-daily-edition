import type { ValidationIssue } from './types.ts';

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Shared taxonomy structural validation for categories.json, stores.json, and budgets.json.
 * Runtime-agnostic (reused by both `scripts/validate.mjs` and the Cloudflare Worker Admin API).
 */
export function validateTaxonomyArrays(
  categories: unknown,
  stores: unknown,
  budgets: unknown
): ValidationIssue[] {
  const errors: ValidationIssue[] = [];

  if (!Array.isArray(categories) || categories.length === 0) {
    errors.push({
      level: 'error',
      code: 'INVALID_CATEGORIES_DATA',
      productId: 'categories.json',
      message: 'src/data/categories.json must be a non-empty array.',
    });
  } else {
    const seen = new Set<string>();
    for (const c of categories as Array<Record<string, unknown>>) {
      if (!c || typeof c.slug !== 'string' || !SLUG_RE.test(c.slug)) {
        errors.push({
          level: 'error',
          code: 'INVALID_CATEGORY_SLUG',
          productId: 'categories.json',
          message: `Invalid category slug "${String(c?.slug)}".`,
        });
      } else if (seen.has(c.slug)) {
        errors.push({
          level: 'error',
          code: 'DUPLICATE_CATEGORY_SLUG',
          productId: 'categories.json',
          message: `Duplicate category slug "${c.slug}".`,
        });
      } else {
        seen.add(c.slug);
      }
      if (typeof c?.name !== 'string' || !c.name.trim()) {
        errors.push({
          level: 'error',
          code: 'INVALID_CATEGORY_NAME',
          productId: 'categories.json',
          message: `Category "${String(c?.slug)}" is missing a name.`,
        });
      }
    }
  }

  if (!Array.isArray(stores) || stores.length === 0) {
    errors.push({
      level: 'error',
      code: 'INVALID_STORES_DATA',
      productId: 'stores.json',
      message: 'src/data/stores.json must be a non-empty array.',
    });
  } else {
    const seen = new Set<string>();
    for (const s of stores as Array<Record<string, unknown>>) {
      if (!s || typeof s.slug !== 'string' || !SLUG_RE.test(s.slug)) {
        errors.push({
          level: 'error',
          code: 'INVALID_STORE_SLUG',
          productId: 'stores.json',
          message: `Invalid store slug "${String(s?.slug)}".`,
        });
      } else if (seen.has(s.slug)) {
        errors.push({
          level: 'error',
          code: 'DUPLICATE_STORE_SLUG',
          productId: 'stores.json',
          message: `Duplicate store slug "${s.slug}".`,
        });
      } else {
        seen.add(s.slug);
      }
      if (!Array.isArray(s?.domains) || s.domains.length === 0) {
        errors.push({
          level: 'error',
          code: 'INVALID_STORE_DOMAINS',
          productId: 'stores.json',
          message: `Store "${String(s?.slug)}" must define at least one domain.`,
        });
      }
    }
  }

  if (!Array.isArray(budgets) || budgets.length === 0) {
    errors.push({
      level: 'error',
      code: 'INVALID_BUDGETS_DATA',
      productId: 'budgets.json',
      message: 'src/data/budgets.json must be a non-empty array.',
    });
  } else {
    const seen = new Set<string>();
    for (const b of budgets as Array<Record<string, unknown>>) {
      if (!b || typeof b.slug !== 'string' || !SLUG_RE.test(b.slug)) {
        errors.push({
          level: 'error',
          code: 'INVALID_BUDGET_SLUG',
          productId: 'budgets.json',
          message: `Invalid budget slug "${String(b?.slug)}".`,
        });
      } else if (seen.has(b.slug)) {
        errors.push({
          level: 'error',
          code: 'DUPLICATE_BUDGET_SLUG',
          productId: 'budgets.json',
          message: `Duplicate budget slug "${b.slug}".`,
        });
      } else {
        seen.add(b.slug);
      }
      if (typeof b?.maxPrice !== 'number' || !Number.isInteger(b.maxPrice) || b.maxPrice <= 0) {
        errors.push({
          level: 'error',
          code: 'INVALID_BUDGET_PRICE',
          productId: 'budgets.json',
          message: `Budget "${String(b?.slug)}" maxPrice must be a positive integer.`,
        });
      }
    }
  }

  return errors;
}
