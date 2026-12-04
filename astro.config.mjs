import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { siteConfig } from './src/config/site.mjs';
import { getSitemapExcludedPaths } from './src/lib/public-routes.mjs';

const excludedPaths = getSitemapExcludedPaths();

export default defineConfig({
  site: siteConfig.siteUrl,
  output: 'static',
  trailingSlash: 'always',
  integrations: [
    sitemap({
      filter: (page) => {
        const pathname = new URL(page).pathname;
        return !excludedPaths.has(pathname) && pathname !== '/404.html';
      },
    }),
  ],
});
