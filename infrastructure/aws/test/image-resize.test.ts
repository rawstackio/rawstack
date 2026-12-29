import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import type { LambdaFunctionURLEvent } from 'aws-lambda';
import sharp from 'sharp';
import { handler } from '../lambda/media-stack/image-resize';

const key = '12345678-1234-4321-8123-123456789abc/12345678-1234-4321-8123-123456789abc/photo.png';

function request(rawQueryString = '', rawPath = `/${key}`) {
  return handler({ rawPath, rawQueryString } as LambdaFunctionURLEvent);
}

async function sourceImage(width: number, height: number) {
  const bytes = await sharp({ create: { width, height, channels: 3, background: 'blue' } })
    .withMetadata()
    .png()
    .toBuffer();
  jest.spyOn(S3Client.prototype, 'send').mockImplementation(async () => ({
    Body: { transformToByteArray: async () => bytes },
    ContentType: 'image/png',
    ContentLength: bytes.length,
  }));
  return bytes;
}

async function render(query = '') {
  const result = await request(query);
  expect(result).toMatchObject({ statusCode: 200, isBase64Encoded: true });
  if (typeof result === 'string' || !result.body) throw new Error('Expected an image response');
  return Buffer.from(result.body, 'base64');
}

beforeEach(() => {
  jest.replaceProperty(process, 'env', { ...process.env, BUCKET_NAME: 'test-media' });
});

afterEach(() => jest.restoreAllMocks());

test('bare asset paths fit the image within the maximum size without cropping', async () => {
  await sourceImage(5000, 500);
  const output = await render();
  const command = jest.mocked(S3Client.prototype.send).mock.calls[0][0] as GetObjectCommand;
  expect(command.input).toEqual({ Bucket: 'test-media', Key: key });
  expect(await sharp(output).metadata()).toMatchObject({ width: 4000, height: 400 });
});

test('a small image is re-encoded without metadata or enlargement', async () => {
  const original = await sourceImage(80, 60);
  const output = await render();
  expect(output.equals(original)).toBe(false);
  const metadata = await sharp(output).metadata();
  expect(metadata).toMatchObject({ width: 80, height: 60 });
  expect(metadata.exif).toBeUndefined();
});

test('format-only requests also respect the maximum size', async () => {
  await sourceImage(500, 5000);
  const output = await render('format=webp');
  expect(await sharp(output).metadata()).toMatchObject({ width: 400, height: 4000, format: 'webp' });
});

test('explicit thumbnail and single-dimension requests still work', async () => {
  await sourceImage(640, 480);
  const thumbnail = await render('w=128&h=128&fit=cover&format=webp');
  expect(await sharp(thumbnail).metadata()).toMatchObject({ width: 128, height: 128, format: 'webp' });
  expect(await sharp(await render('w=320')).metadata()).toMatchObject({ width: 320, height: 240 });
});

test('invalid paths and dimensions are rejected before fetching the file', async () => {
  const send = jest.spyOn(S3Client.prototype, 'send');
  await expect(request('', '/invalid.png')).resolves.toMatchObject({ statusCode: 404 });
  await expect(request('w=0')).resolves.toMatchObject({ statusCode: 400 });
  await expect(request('h=4001')).resolves.toMatchObject({ statusCode: 400 });
  await expect(request('w=64&w=128')).resolves.toMatchObject({ statusCode: 400 });
  expect(send).not.toHaveBeenCalled();
});
