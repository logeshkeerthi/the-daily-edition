import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import {
  comparisonFrontmatterSchema,
  guideFrontmatterSchema,
} from './lib/editorial-schema';

/**
 * Editorial content collections.
 *
 * Schemas are defined once in `src/lib/editorial-schema.ts` and reused by both
 * Astro Content Collections and the standalone repository validator (`npm run validate`).
 */

const guides = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/guides' }),
  schema: guideFrontmatterSchema,
});

const comparisons = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/comparisons' }),
  schema: comparisonFrontmatterSchema,
});

export const collections = { guides, comparisons };
