export const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB
export const MIN_IMAGE_DIMENSION = 400;
export const MAX_IMAGE_DIMENSION = 10000;

export type AllowedImageFormat = 'jpeg' | 'png' | 'webp' | 'avif';

export interface ValidatedImageResult {
  format: AllowedImageFormat;
  extension: 'jpg' | 'png' | 'webp' | 'avif';
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/avif';
  width: number;
  height: number;
  bytes: Uint8Array;
  metadataStripped: boolean;
  metadataNote: string;
}

export class ImageValidationError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status = 400) {
    super(message);
    this.name = 'ImageValidationError';
    this.code = code;
    this.status = status;
  }
}

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function readU16BE(b: Uint8Array, o: number): number {
  return (b[o] << 8) | b[o + 1];
}
function readU16LE(b: Uint8Array, o: number): number {
  return b[o] | (b[o + 1] << 8);
}
function readU32BE(b: Uint8Array, o: number): number {
  return ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
}
function readU32LE(b: Uint8Array, o: number): number {
  return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
}
function readAscii(b: Uint8Array, o: number, len: number): string {
  let s = '';
  for (let i = 0; i < len && o + i < b.length; i++) s += String.fromCharCode(b[o + i]);
  return s;
}

function concatBytes(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((acc, p) => acc + p.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

/**
 * Reject obvious SVG / XML / HTML payloads immediately before signature parsing.
 */
function looksLikeTextOrSvg(bytes: Uint8Array): boolean {
  const head = readAscii(bytes, 0, Math.min(256, bytes.length)).trimStart().toLowerCase();
  return (
    head.startsWith('<svg') ||
    head.startsWith('<?xml') ||
    head.startsWith('<!doctype') ||
    head.startsWith('<html') ||
    head.includes('<svg')
  );
}

/**
 * Validate PNG structure (signature, IHDR dimensions, intact chunks, IEND terminator)
 * and strip ancillary metadata chunks (eXIf, tEXt, iTXt, zTXt) losslessly.
 */
function parseAndCleanPng(bytes: Uint8Array): ValidatedImageResult {
  if (bytes.length < 33) {
    throw new ImageValidationError('TRUNCATED_IMAGE', 'PNG file is truncated or malformed.');
  }

  let offset = 8;
  let width = 0;
  let height = 0;
  let sawIhdr = false;
  let sawIdat = false;
  let sawIend = false;
  let stripped = false;

  const keptChunks: Uint8Array[] = [bytes.subarray(0, 8)];
  const STRIP_CHUNKS = new Set(['eXIf', 'tEXt', 'iTXt', 'zTXt']);

  while (offset + 12 <= bytes.length) {
    const chunkLen = readU32BE(bytes, offset);
    const chunkType = readAscii(bytes, offset + 4, 4);
    const chunkEnd = offset + 12 + chunkLen;
    if (chunkEnd > bytes.length) {
      throw new ImageValidationError('TRUNCATED_IMAGE', 'PNG chunk exceeds file length.');
    }

    if (chunkType === 'IHDR') {
      if (sawIhdr || chunkLen !== 13) {
        throw new ImageValidationError('MALFORMED_IMAGE', 'PNG IHDR chunk is invalid.');
      }
      width = readU32BE(bytes, offset + 8);
      height = readU32BE(bytes, offset + 12);
      sawIhdr = true;
    } else if (chunkType === 'IDAT') {
      sawIdat = true;
    } else if (chunkType === 'IEND') {
      if (chunkLen !== 0) {
        throw new ImageValidationError('MALFORMED_IMAGE', 'PNG IEND chunk is malformed.');
      }
      sawIend = true;
      keptChunks.push(bytes.subarray(offset, chunkEnd));
      break;
    }

    if (STRIP_CHUNKS.has(chunkType)) {
      stripped = true;
    } else if (chunkType !== 'IEND') {
      keptChunks.push(bytes.subarray(offset, chunkEnd));
    }

    offset = chunkEnd;
  }

  if (!sawIhdr || !sawIdat || !sawIend) {
    throw new ImageValidationError('TRUNCATED_IMAGE', 'PNG file is missing required IHDR, IDAT, or IEND chunks.');
  }

  assertValidDimensions(width, height);

  return {
    format: 'png',
    extension: 'png',
    mimeType: 'image/png',
    width,
    height,
    bytes: stripped ? concatBytes(keptChunks) : bytes,
    metadataStripped: true,
    metadataNote: stripped
      ? 'PNG metadata chunks (eXIf/tEXt/iTXt/zTXt) stripped losslessly.'
      : 'No PNG metadata chunks present.',
  };
}

/**
 * Validate JPEG structure (SOI, SOF dimensions, SOS scan data, EOI terminator)
 * and strip EXIF/XMP/IPTC/comment metadata segments (APP1–APP15, COM) losslessly.
 */
function parseAndCleanJpeg(bytes: Uint8Array): ValidatedImageResult {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    throw new ImageValidationError('MALFORMED_IMAGE', 'JPEG SOI header is invalid.');
  }

  // Must end with EOI (0xFF 0xD9), allowing trailing 0x00/0xFF padding only after checking
  let eoiIdx = -1;
  for (let i = bytes.length - 2; i >= 2; i--) {
    if (bytes[i] === 0xff && bytes[i + 1] === 0xd9) {
      eoiIdx = i;
      break;
    }
    if (bytes[i + 1] !== 0x00 && bytes[i + 1] !== 0xff) break;
  }
  if (eoiIdx === -1) {
    throw new ImageValidationError('TRUNCATED_IMAGE', 'JPEG file is truncated (missing EOI marker).');
  }

  const SOF_MARKERS = new Set([
    0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf,
  ]);

  let offset = 2;
  let width = 0;
  let height = 0;
  let sawSos = false;
  let stripped = false;
  const kept: Uint8Array[] = [bytes.subarray(0, 2)];

  while (offset < eoiIdx) {
    if (bytes[offset] !== 0xff) {
      throw new ImageValidationError('MALFORMED_IMAGE', 'Invalid JPEG marker structure.');
    }
    while (offset < eoiIdx && bytes[offset] === 0xff) offset++;
    if (offset >= eoiIdx) break;
    const marker = bytes[offset++];

    if (marker === 0xd9) break;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      kept.push(new Uint8Array([0xff, marker]));
      continue;
    }

    if (offset + 2 > bytes.length) {
      throw new ImageValidationError('TRUNCATED_IMAGE', 'Truncated JPEG segment header.');
    }
    const segLen = readU16BE(bytes, offset);
    if (segLen < 2 || offset + segLen > bytes.length) {
      throw new ImageValidationError('TRUNCATED_IMAGE', 'JPEG segment length exceeds file bounds.');
    }

    if (SOF_MARKERS.has(marker)) {
      if (segLen < 7) {
        throw new ImageValidationError('MALFORMED_IMAGE', 'JPEG SOF segment is malformed.');
      }
      height = readU16BE(bytes, offset + 3);
      width = readU16BE(bytes, offset + 5);
    }

    if (marker === 0xda) {
      // SOS (Start of Scan): remainder through EOI is entropy-coded image data
      sawSos = true;
      kept.push(new Uint8Array([0xff, marker]), bytes.subarray(offset, eoiIdx + 2));
      break;
    }

    // Strip APP1..APP15 (EXIF/XMP/IPTC/ICC metadata) and COM (0xFE) comments; keep APP0 (JFIF)
    const isMetadataSegment = (marker >= 0xe1 && marker <= 0xef) || marker === 0xfe;
    if (isMetadataSegment) {
      stripped = true;
    } else {
      kept.push(new Uint8Array([0xff, marker]), bytes.subarray(offset, offset + segLen));
    }

    offset += segLen;
  }

  if (!sawSos || width === 0 || height === 0) {
    throw new ImageValidationError('MALFORMED_IMAGE', 'JPEG is missing valid frame dimensions or image scan data.');
  }

  assertValidDimensions(width, height);

  return {
    format: 'jpeg',
    extension: 'jpg',
    mimeType: 'image/jpeg',
    width,
    height,
    bytes: stripped ? concatBytes(kept) : bytes.subarray(0, eoiIdx + 2),
    metadataStripped: true,
    metadataNote: stripped
      ? 'JPEG EXIF/APP1-APP15/COM metadata segments stripped losslessly.'
      : 'No JPEG EXIF metadata segments present.',
  };
}

/**
 * Validate WebP RIFF container, declared size (catches truncation), and VP8 / VP8L / VP8X dimensions.
 */
function parseWebp(bytes: Uint8Array): ValidatedImageResult {
  if (bytes.length < 30) {
    throw new ImageValidationError('TRUNCATED_IMAGE', 'WebP file is truncated.');
  }
  const riffSize = readU32LE(bytes, 4);
  if (riffSize + 8 > bytes.length) {
    throw new ImageValidationError('TRUNCATED_IMAGE', 'WebP RIFF payload is truncated.');
  }

  const chunkType = readAscii(bytes, 12, 4);
  const chunkSize = readU32LE(bytes, 16);
  if (20 + chunkSize > bytes.length) {
    throw new ImageValidationError('TRUNCATED_IMAGE', 'WebP primary chunk is truncated.');
  }

  let width = 0;
  let height = 0;

  if (chunkType === 'VP8 ') {
    // Lossy VP8 bitstream: keyframe start code 0x9D 0x01 0x2A at byte 23..25
    if (bytes.length < 30 || bytes[23] !== 0x9d || bytes[24] !== 0x01 || bytes[25] !== 0x2a) {
      throw new ImageValidationError('MALFORMED_IMAGE', 'WebP VP8 keyframe header is invalid.');
    }
    width = readU16LE(bytes, 26) & 0x3fff;
    height = readU16LE(bytes, 28) & 0x3fff;
  } else if (chunkType === 'VP8L') {
    // Lossless VP8L: signature byte 0x2F at offset 20
    if (bytes.length < 25 || bytes[20] !== 0x2f) {
      throw new ImageValidationError('MALFORMED_IMAGE', 'WebP VP8L header is invalid.');
    }
    const bits = readU32LE(bytes, 21);
    width = (bits & 0x3fff) + 1;
    height = ((bits >> 14) & 0x3fff) + 1;
  } else if (chunkType === 'VP8X') {
    if (bytes.length < 30 || chunkSize < 10) {
      throw new ImageValidationError('MALFORMED_IMAGE', 'WebP VP8X header is invalid.');
    }
    width = 1 + (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16));
    height = 1 + (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16));
  } else {
    throw new ImageValidationError('MALFORMED_IMAGE', 'Unsupported or malformed WebP chunk header.');
  }

  assertValidDimensions(width, height);

  return {
    format: 'webp',
    extension: 'webp',
    mimeType: 'image/webp',
    width,
    height,
    bytes,
    metadataStripped: false,
    metadataNote:
      'WebP validated in Worker; Astro build-time astro:assets (sharp) re-encodes and strips metadata on publish.',
  };
}

/**
 * Validate AVIF ISO-BMFF ftyp box + walk container boxes to locate `ispe` image spatial extents.
 */
function parseAvif(bytes: Uint8Array): ValidatedImageResult {
  if (bytes.length < 24) {
    throw new ImageValidationError('TRUNCATED_IMAGE', 'AVIF file is truncated.');
  }
  const ftypSize = readU32BE(bytes, 0);
  if (ftypSize < 16 || ftypSize > bytes.length || readAscii(bytes, 4, 4) !== 'ftyp') {
    throw new ImageValidationError('MALFORMED_IMAGE', 'AVIF ftyp box is invalid.');
  }

  const majorBrand = readAscii(bytes, 8, 4);
  const compatBrands: string[] = [majorBrand];
  for (let o = 16; o + 4 <= ftypSize; o += 4) {
    compatBrands.push(readAscii(bytes, o, 4));
  }
  if (!compatBrands.includes('avif') && !compatBrands.includes('avis')) {
    throw new ImageValidationError('UNSUPPORTED_FORMAT', 'ISO BMFF file is not an AVIF image.');
  }

  let width = 0;
  let height = 0;

  function scanBoxes(start: number, end: number, depth: number): void {
    if (depth > 8) return;
    let pos = start;
    while (pos + 8 <= end) {
      let boxSize = readU32BE(bytes, pos);
      const boxType = readAscii(bytes, pos + 4, 4);
      let headerLen = 8;
      if (boxSize === 1) {
        // 64-bit extended size (reject > 32-bit for 2MB upload cap)
        if (pos + 16 > end) throw new ImageValidationError('TRUNCATED_IMAGE', 'Truncated AVIF box.');
        const hi = readU32BE(bytes, pos + 8);
        const lo = readU32BE(bytes, pos + 12);
        if (hi !== 0) throw new ImageValidationError('MALFORMED_IMAGE', 'AVIF box size overflow.');
        boxSize = lo;
        headerLen = 16;
      } else if (boxSize === 0) {
        boxSize = end - pos;
      }

      if (boxSize < headerLen || pos + boxSize > end) {
        throw new ImageValidationError('TRUNCATED_IMAGE', 'AVIF box extends past end of file.');
      }

      const contentStart = pos + headerLen;
      const boxEnd = pos + boxSize;

      if (boxType === 'ispe') {
        if (boxEnd - contentStart < 12) {
          throw new ImageValidationError('MALFORMED_IMAGE', 'AVIF ispe box is truncated.');
        }
        const w = readU32BE(bytes, contentStart + 4);
        const h = readU32BE(bytes, contentStart + 8);
        if (w > width || h > height) {
          width = w;
          height = h;
        }
      } else if (boxType === 'meta') {
        // FullBox: 4 bytes version+flags before child boxes
        if (contentStart + 4 <= boxEnd) scanBoxes(contentStart + 4, boxEnd, depth + 1);
      } else if (boxType === 'iprp' || boxType === 'ipco') {
        scanBoxes(contentStart, boxEnd, depth + 1);
      }

      pos = boxEnd;
    }
  }

  scanBoxes(0, bytes.length, 0);

  if (width === 0 || height === 0) {
    throw new ImageValidationError('MALFORMED_IMAGE', 'AVIF image dimensions (ispe box) were not found.');
  }

  assertValidDimensions(width, height);

  return {
    format: 'avif',
    extension: 'avif',
    mimeType: 'image/avif',
    width,
    height,
    bytes,
    metadataStripped: false,
    metadataNote:
      'AVIF validated in Worker; Astro build-time astro:assets (sharp) re-encodes and strips metadata on publish.',
  };
}

function assertValidDimensions(width: number, height: number): void {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) {
    throw new ImageValidationError('MALFORMED_IMAGE', 'Image dimensions could not be determined.');
  }
  if (width < MIN_IMAGE_DIMENSION || height < MIN_IMAGE_DIMENSION) {
    throw new ImageValidationError(
      'IMAGE_TOO_SMALL',
      `Image dimensions (${width}×${height}) are below the minimum ${MIN_IMAGE_DIMENSION}×${MIN_IMAGE_DIMENSION} pixels.`
    );
  }
  if (width > MAX_IMAGE_DIMENSION || height > MAX_IMAGE_DIMENSION) {
    throw new ImageValidationError(
      'IMAGE_TOO_LARGE_DIMENSIONS',
      `Image dimensions (${width}×${height}) exceed the maximum allowed ${MAX_IMAGE_DIMENSION}×${MAX_IMAGE_DIMENSION} pixels.`
    );
  }
}

/**
 * Inspect actual binary magic bytes (never filename or browser Content-Type),
 * enforce size <= 2 MB and dimensions >= 400×400, reject SVG/malformed/truncated files,
 * and strip EXIF/metadata where lossless binary stripping is supported.
 */
export function validateAndSanitizeImage(bytes: Uint8Array): ValidatedImageResult {
  if (!(bytes instanceof Uint8Array) || bytes.byteLength === 0) {
    throw new ImageValidationError('EMPTY_IMAGE', 'Uploaded image file is empty.');
  }
  if (bytes.byteLength > MAX_IMAGE_BYTES) {
    throw new ImageValidationError(
      'IMAGE_TOO_LARGE',
      `Image exceeds the maximum allowed size of ${MAX_IMAGE_BYTES} bytes (2 MB).`,
      413
    );
  }

  if (looksLikeTextOrSvg(bytes)) {
    throw new ImageValidationError(
      'SVG_NOT_ALLOWED',
      'SVG and text/XML payloads are not permitted. Upload JPEG, PNG, WebP, or AVIF.'
    );
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return parseAndCleanPng(bytes);
  }

  // JPEG: FF D8 FF
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return parseAndCleanJpeg(bytes);
  }

  // WebP: RIFF .... WEBP
  if (
    bytes.length >= 12 &&
    readAscii(bytes, 0, 4) === 'RIFF' &&
    readAscii(bytes, 8, 4) === 'WEBP'
  ) {
    return parseWebp(bytes);
  }

  // AVIF: .... ftyp (avif/avis)
  if (bytes.length >= 16 && readAscii(bytes, 4, 4) === 'ftyp') {
    return parseAvif(bytes);
  }

  throw new ImageValidationError(
    'UNSUPPORTED_IMAGE_SIGNATURE',
    'Unrecognized image file signature. Only JPEG, PNG, WebP, and AVIF are allowed.'
  );
}

/**
 * Derive a deterministic, path-traversal-proof product image filename & repository path
 * strictly from the validated product slug and binary-detected format extension.
 */
export function buildSafeProductImagePath(
  rawProductSlug: string,
  extension: 'jpg' | 'png' | 'webp' | 'avif'
): { filename: string; repoPath: string } {
  const slug = rawProductSlug.trim().toLowerCase();
  if (
    !slug ||
    slug === 'page' ||
    slug.includes('..') ||
    slug.includes('/') ||
    slug.includes('\\') ||
    !SLUG_RE.test(slug)
  ) {
    throw new ImageValidationError(
      'INVALID_PRODUCT_SLUG',
      'Product slug must be lowercase kebab-case without path characters.'
    );
  }
  const filename = `${slug}.${extension}`;
  const repoPath = `src/assets/products/${filename}`;
  return { filename, repoPath };
}
