import type { ImageMetadata } from 'astro';

/**
 * Compile-time glob resolving all local product images placed under src/assets/products/.
 * The future Session 3E CLI copies images directly into src/assets/products/<slug>.<ext>,
 * and Astro's built-in astro:assets (sharp) optimizes them to WebP + responsive sizes at build time.
 */
const productImageModules = import.meta.glob<{ default: ImageMetadata }>(
  '/src/assets/products/*.{jpg,jpeg,png,webp,avif}',
  { eager: true }
);

const imageMap = new Map<string, ImageMetadata>();

for (const [fullPath, mod] of Object.entries(productImageModules)) {
  const filename = fullPath.split('/').pop();
  if (filename && mod?.default) {
    imageMap.set(filename, mod.default);
  }
}

/**
 * Resolve a product image filename (e.g. "sony-wh-1000xm5.png") to Astro ImageMetadata.
 * Returns null if the image file is missing so components can degrade gracefully
 * while validation reports the missing asset explicitly.
 */
export function resolveProductImage(filename: string | undefined | null): ImageMetadata | null {
  if (!filename) return null;
  const normalized = filename.replace(/^\/+/, '').replace(/^products\//, '');
  return imageMap.get(normalized) ?? null;
}

export function hasProductImage(filename: string | undefined | null): boolean {
  return resolveProductImage(filename) !== null;
}

export function listAvailableProductImages(): string[] {
  return Array.from(imageMap.keys()).sort();
}
