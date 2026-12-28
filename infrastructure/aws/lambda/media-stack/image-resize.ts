import type { LambdaFunctionURLEvent, LambdaFunctionURLResult } from 'aws-lambda';
import { GetObjectCommand, S3Client, S3ServiceException } from '@aws-sdk/client-s3';
import sharp from 'sharp';

const MAX_DIMENSION = 4000;
const MAX_SOURCE_BYTES = 10 * 1024 * 1024;
// A buffered Lambda URL has a 6 MiB response limit, including base64 and JSON.
const MAX_OUTPUT_BYTES = 4 * 1024 * 1024;
const UUID_PATTERN = '[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}';
const SOURCE_PATH = new RegExp(`^${UUID_PATTERN}/${UUID_PATTERN}/[a-z0-9_][a-z0-9_.-]{0,179}$`, 'i');
const FITS = ['cover', 'contain', 'fill', 'inside', 'outside'] as const;
const OUTPUT_TYPES = {
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  avif: 'image/avif',
} as const;
const INPUT_FORMATS = {
  'image/jpeg': 'jpeg',
  'image/jpg': 'jpeg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
} as const;
const s3 = new S3Client({});

function failure(statusCode: number, body: string): LambdaFunctionURLResult {
  return { statusCode, headers: { 'Cache-Control': 'no-store' }, body };
}

function parseInteger(value: string | null): number | undefined {
  if (value === null) return undefined;
  return /^[1-9]\d*$/.test(value) ? Number(value) : Number.NaN;
}

export async function handler(event: LambdaFunctionURLEvent): Promise<LambdaFunctionURLResult> {
  const key = event.rawPath.slice(1);
  const params = new URLSearchParams(event.rawQueryString);
  const bucketName = process.env.BUCKET_NAME;
  if (!bucketName) return failure(503, 'Image resizing is unavailable');
  if (!event.rawPath.startsWith('/') || !SOURCE_PATH.test(key)) return failure(404, 'Image not found');
  for (const parameter of ['w', 'h', 'fit', 'q', 'format']) {
    if (params.getAll(parameter).length > 1) return failure(400, 'Duplicate image transform parameter');
  }

  const width = parseInteger(params.get('w'));
  const height = parseInteger(params.get('h'));
  const format = params.get('format');
  const fit = params.get('fit') ?? 'cover';
  const quality = parseInteger(params.get('q'));

  if (
    [width, height].some(
      (value) => value !== undefined && (!Number.isInteger(value) || value < 1 || value > MAX_DIMENSION),
    ) ||
    !FITS.includes(fit as (typeof FITS)[number]) ||
    (format !== null && !Object.prototype.hasOwnProperty.call(OUTPUT_TYPES, format)) ||
    (quality !== undefined && (!Number.isInteger(quality) || quality < 1 || quality > 100))
  ) {
    return failure(400, 'Invalid image transform');
  }

  let original;
  try {
    original = await s3.send(new GetObjectCommand({ Bucket: bucketName, Key: key }));
  } catch (error) {
    if (error instanceof S3ServiceException && (error.name === 'NoSuchKey' || error.$metadata.httpStatusCode === 403)) {
      return failure(404, 'Image not found');
    }
    console.error('Failed to fetch original image', error);
    return failure(502, 'Failed to fetch image');
  }

  if (!original.Body) return failure(404, 'Image not found');
  const sourceType = original.ContentType as keyof typeof INPUT_FORMATS;
  if (
    !Object.prototype.hasOwnProperty.call(INPUT_FORMATS, sourceType) ||
    !original.ContentLength ||
    original.ContentLength > MAX_SOURCE_BYTES
  ) {
    if ('destroy' in original.Body) original.Body.destroy();
    return failure(422, 'Unsupported source image');
  }

  try {
    // Normalize EXIF orientation before resizing, and never upscale the original.
    const source = sharp(await original.Body.transformToByteArray(), { limitInputPixels: 40_000_000 });
    const metadata = await source.metadata();
    if (metadata.format !== INPUT_FORMATS[sourceType]) return failure(422, 'Image does not match its MIME type');

    const useMaxSize = width === undefined && height === undefined;
    let image = source.rotate().resize({
      width: useMaxSize ? MAX_DIMENSION : width,
      height: useMaxSize ? MAX_DIMENSION : height,
      fit: useMaxSize ? 'inside' : (fit as (typeof FITS)[number]),
      withoutEnlargement: true,
    });

    const outputFormat = format as keyof typeof OUTPUT_TYPES | null;
    if (outputFormat) {
      image = image.toFormat(outputFormat, { quality: quality ?? (outputFormat === 'png' ? undefined : 80) });
    } else if (quality !== undefined) {
      image = image.toFormat(INPUT_FORMATS[sourceType], { quality });
    }

    const output = await image.toBuffer();
    if (output.length > MAX_OUTPUT_BYTES) {
      return failure(422, 'Transformed image is too large. Request smaller dimensions or a more compact format.');
    }

    return {
      statusCode: 200,
      headers: {
        'Content-Type': outputFormat ? OUTPUT_TYPES[outputFormat] : sourceType,
        'Cache-Control': 'public, max-age=0, s-maxage=60, stale-if-error=0',
      },
      body: output.toString('base64'),
      isBase64Encoded: true,
    };
  } catch (error) {
    console.error('Failed to process image', error);
    return failure(422, 'Failed to process image');
  }
}
