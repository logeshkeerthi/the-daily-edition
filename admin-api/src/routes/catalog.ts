import type { GitHubRepoClient } from '../github/client.ts';
import { jsonResponse } from '../security/cors.ts';
import { parseEditorialMarkdown } from '../validation/repository.ts';

export async function handleGetCatalog(
  github: GitHubRepoClient,
  allowedOrigin: string | null
): Promise<Response> {
  const snapshot = await github.readRepoSnapshot();

  const products = JSON.parse(snapshot.productsRaw);
  const categories = JSON.parse(snapshot.categoriesRaw);
  const stores = JSON.parse(snapshot.storesRaw);
  const budgets = JSON.parse(snapshot.budgetsRaw);

  const guides = snapshot.guides.map((g) => {
    const parsed = parseEditorialMarkdown(g.slug, g.path, g.content);
    return {
      slug: g.slug,
      path: g.path,
      sha: g.sha,
      frontmatter: parsed.frontmatter,
      parseError: parsed.parseError ?? null,
    };
  });

  const comparisons = snapshot.comparisons.map((c) => {
    const parsed = parseEditorialMarkdown(c.slug, c.path, c.content);
    return {
      slug: c.slug,
      path: c.path,
      sha: c.sha,
      frontmatter: parsed.frontmatter,
      parseError: parsed.parseError ?? null,
    };
  });

  return jsonResponse(
    {
      headSha: snapshot.headSha,
      fileShas: snapshot.fileShas,
      products,
      categories,
      stores,
      budgets,
      images: snapshot.imageFiles,
      guides,
      comparisons,
    },
    200,
    allowedOrigin
  );
}
