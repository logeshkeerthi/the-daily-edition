import { siteConfig } from '../config/site.mjs';
import type { EnrichedProduct } from './types';

export const absoluteUrl = (path: string): string =>
  new URL(path, `${siteConfig.siteUrl}/`).toString();

const publisher = () => ({ '@type': 'Organization', name: siteConfig.brandName });

/**
 * Article structured data. Author is only a Person when a real author is supplied in the
 * content frontmatter; otherwise the publisher organisation is credited. Never fabricates one.
 */
export function articleJsonLd(opts: {
  headline: string;
  description: string;
  path: string;
  datePublished: string;
  dateModified: string;
  author?: string;
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: opts.headline,
    description: opts.description,
    mainEntityOfPage: absoluteUrl(opts.path),
    datePublished: opts.datePublished,
    dateModified: opts.dateModified,
    author: opts.author ? { '@type': 'Person', name: opts.author } : publisher(),
    publisher: publisher(),
  };
}

/**
 * Product structured data — deliberately minimal and truthful:
 *  - No AggregateRating / Review (the site holds no verified ratings or reviews).
 *  - No availability / priceValidUntil (the site makes no stock or validity claims).
 * Callers must only emit this for indexable, non-expired products.
 */
export function productJsonLd(product: EnrichedProduct, imageUrl: string | undefined, description: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    description,
    url: absoluteUrl(product.url),
    ...(imageUrl ? { image: [imageUrl] } : {}),
    offers: {
      '@type': 'Offer',
      url: product.link,
      priceCurrency: siteConfig.currency,
      price: product.price,
      seller: { '@type': 'Organization', name: product.storeName },
    },
  };
}
