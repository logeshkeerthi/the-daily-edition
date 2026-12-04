import { AuthError, verifyCloudflareAccessRequest } from './auth/access.ts';
import { type AdminApiEnv, ConfigError, resolveConfig } from './env.ts';
import { ConflictError, GitHubApiError, GitHubRepoClient } from './github/client.ts';
import { handleGetCatalog } from './routes/catalog.ts';
import { handleHealth } from './routes/health.ts';
import { handleUploadImage } from './routes/images.ts';
import { handleUpsertProduct } from './routes/products.ts';
import { handleValidate } from './routes/validate.ts';
import { BadRequestError, PayloadTooLargeError } from './security/body.ts';
import { buildCorsHeaders, enforceOriginPolicy, jsonResponse, SECURITY_HEADERS } from './security/cors.ts';
import { ImageValidationError } from './security/image.ts';

export interface HandlerOptions {
  fetchImpl?: typeof fetch;
  nowMs?: () => number;
}

/**
 * Create the private Admin API fetch handler.
 * Accepts optional injected `fetchImpl` and `nowMs` for isolated unit tests.
 */
export function createAdminApiHandler(options: HandlerOptions = {}) {
  return async function handleRequest(request: Request, env: AdminApiEnv): Promise<Response> {
    let config;
    try {
      config = resolveConfig(env);
    } catch (err) {
      if (err instanceof ConfigError) {
        return jsonResponse(
          { error: { code: 'SERVICE_MISCONFIGURED', message: 'Admin API is not configured.' } },
          503
        );
      }
      return jsonResponse(
        { error: { code: 'INTERNAL_ERROR', message: 'Unexpected server error.' } },
        500
      );
    }

    const originCheck = enforceOriginPolicy(request, config);
    if (!originCheck.ok) {
      return originCheck.response;
    }
    const allowedOrigin = originCheck.allowedOrigin;

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          ...SECURITY_HEADERS,
          ...buildCorsHeaders(allowedOrigin),
        },
      });
    }

    try {
      // Mandatory Cloudflare Access JWT cryptographic verification on EVERY endpoint
      const identity = await verifyCloudflareAccessRequest(request, config, {
        fetchImpl: options.fetchImpl,
        nowMs: options.nowMs ? options.nowMs() : Date.now(),
      });

      const url = new URL(request.url);
      const pathname = url.pathname.replace(/\/+$/, '') || '/';

      if (pathname === '/api/health' && request.method === 'GET') {
        return handleHealth(config, allowedOrigin);
      }

      const github = new GitHubRepoClient(config, options.fetchImpl ?? fetch);

      if (pathname === '/api/catalog' && request.method === 'GET') {
        return await handleGetCatalog(github, allowedOrigin);
      }

      if (pathname === '/api/validate' && request.method === 'POST') {
        return await handleValidate(request, github, allowedOrigin);
      }

      if (pathname === '/api/products' && request.method === 'POST') {
        return await handleUpsertProduct(request, github, identity, allowedOrigin);
      }

      if (pathname === '/api/images' && request.method === 'POST') {
        return await handleUploadImage(request, github, identity, allowedOrigin);
      }

      return jsonResponse(
        { error: { code: 'NOT_FOUND', message: 'Endpoint not found.' } },
        404,
        allowedOrigin
      );
    } catch (err) {
      if (err instanceof AuthError) {
        return jsonResponse(
          { error: { code: err.code, message: err.message } },
          err.status,
          allowedOrigin
        );
      }
      if (err instanceof ConflictError) {
        return jsonResponse(
          { error: { code: 'HEAD_CONFLICT', message: err.message } },
          409,
          allowedOrigin
        );
      }
      if (err instanceof PayloadTooLargeError) {
        return jsonResponse(
          { error: { code: 'PAYLOAD_TOO_LARGE', message: err.message } },
          413,
          allowedOrigin
        );
      }
      if (err instanceof ImageValidationError) {
        return jsonResponse(
          { error: { code: err.code, message: err.message } },
          err.status,
          allowedOrigin
        );
      }
      if (err instanceof BadRequestError) {
        return jsonResponse(
          { error: { code: err.code, message: err.message } },
          400,
          allowedOrigin
        );
      }
      if (err instanceof GitHubApiError) {
        return jsonResponse(
          { error: { code: 'UPSTREAM_REPOSITORY_ERROR', message: err.message } },
          err.status,
          allowedOrigin
        );
      }

      // Safe fallback: never expose stack traces, secrets, or tokens
      return jsonResponse(
        { error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } },
        500,
        allowedOrigin
      );
    }
  };
}

const defaultHandler = createAdminApiHandler();

export default {
  fetch(request: Request, env: AdminApiEnv): Promise<Response> {
    return defaultHandler(request, env);
  },
};
