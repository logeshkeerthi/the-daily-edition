export class PayloadTooLargeError extends Error {
  readonly maxBytes: number;

  constructor(maxBytes: number, message?: string) {
    super(message ?? `Request payload exceeds maximum allowed size of ${maxBytes} bytes.`);
    this.name = 'PayloadTooLargeError';
    this.maxBytes = maxBytes;
  }
}

export class BadRequestError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'BadRequestError';
    this.code = code;
  }
}

/**
 * Stream a Request body with a strict byte ceiling, aborting immediately before
 * buffering oversized payloads into memory (checks both Content-Length and actual chunks).
 */
export async function readBoundedBodyBytes(request: Request, maxBytes: number): Promise<Uint8Array> {
  const declaredLen = request.headers.get('Content-Length');
  if (declaredLen !== null) {
    const parsed = Number(declaredLen);
    if (!Number.isFinite(parsed) || parsed < 0) {
      throw new BadRequestError('INVALID_CONTENT_LENGTH', 'Content-Length header is invalid.');
    }
    if (parsed > maxBytes) {
      throw new PayloadTooLargeError(maxBytes);
    }
  }

  if (!request.body) {
    return new Uint8Array(0);
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;

      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new PayloadTooLargeError(maxBytes);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

export async function readBoundedJson<T = unknown>(request: Request, maxBytes: number): Promise<T> {
  const ct = (request.headers.get('Content-Type') ?? '').toLowerCase();
  if (!ct.includes('application/json')) {
    throw new BadRequestError('UNSUPPORTED_MEDIA_TYPE', 'Content-Type must be application/json.');
  }
  const bytes = await readBoundedBodyBytes(request, maxBytes);
  try {
    return JSON.parse(new TextDecoder().decode(bytes)) as T;
  } catch {
    throw new BadRequestError('INVALID_JSON', 'Request body is not valid JSON.');
  }
}
