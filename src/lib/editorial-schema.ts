import { z as astroZod } from 'astro/zod';
import {
  createEditorialSchemas,
  createEditorialValidator,
} from './editorial-core.ts';

export type {
  ComparisonFrontmatterLike,
  EditorialValidationInput,
  EditorialValidationResult,
  GuideFrontmatterLike,
  RawEditorialFile,
} from './editorial-core.ts';

export { createEditorialSchemas, createEditorialValidator } from './editorial-core.ts';

/**
 * Astro-bound editorial Zod schemas and validator.
 * Delegates 100% of schema and validation logic to `src/lib/editorial-core.ts`
 * so Astro, `scripts/validate.mjs`, and the Cloudflare Worker Admin API share
 * one single source of truth.
 */
export const {
  isoDate,
  faqSchema,
  guideFrontmatterSchema,
  comparisonFrontmatterSchema,
} = createEditorialSchemas(astroZod);

export const validateEditorialData = createEditorialValidator(astroZod);

export type GuideFrontmatter = astroZod.infer<typeof guideFrontmatterSchema>;
export type ComparisonFrontmatter = astroZod.infer<typeof comparisonFrontmatterSchema>;
