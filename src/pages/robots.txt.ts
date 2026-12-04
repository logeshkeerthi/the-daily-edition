import type { APIRoute } from 'astro';
import { siteConfig } from '../config/site.mjs';

export const prerender = true;

/**
 * Generates /robots.txt aligned with the site's canonical siteUrl and sitemap.
 *
 * Intentionally does NOT disallow /search/ or other noindex routes so search engines can
 * crawl them and observe their `<meta name="robots" content="noindex, follow">` directive.
 */
export const GET: APIRoute = () => {
  const body = [
    'User-agent: *',
    'Allow: /',
    '',
    `Sitemap: ${siteConfig.siteUrl}/sitemap-index.xml`,
    '',
  ].join('\n');

  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
    },
  });
};
