import type { ResolvedConfig } from '../env.ts';
import { jsonResponse } from '../security/cors.ts';

export function handleHealth(config: ResolvedConfig, allowedOrigin: string | null): Response {
  return jsonResponse(
    {
      status: 'ok',
      service: 'daily-edition-admin-api',
      version: config.apiVersion,
    },
    200,
    allowedOrigin
  );
}
