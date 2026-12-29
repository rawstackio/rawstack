import { GetObjectCommand, HeadObjectCommand, S3Client } from '@aws-sdk/client-s3';
import * as sharp from 'sharp';
import { ConfigService } from '@nestjs/config';
import { ServiceUnavailableException } from '@nestjs/common';
import { MediaStorage } from '~/media/infrastructure/persistence/aws-s3/media-storage';

describe('MediaStorage', () => {
  const path = 'owner/upload/photo.png';

  test('signs the expected upload size, MIME type and write-once condition', async () => {
    const env = jest.replaceProperty(process, 'env', {
      AWS_ACCESS_KEY_ID: 'test-access-key',
      AWS_SECRET_ACCESS_KEY: 'test-secret-key',
    });
    const storage = new MediaStorage(
      new ConfigService({
        MEDIA_BUCKET_NAME: 'test-bucket',
        MEDIA_S3_REGION: 'eu-west-1',
      }),
    );

    try {
      const url = new URL(await storage.signUpload(path, 'image/png', 512));
      expect(url.hostname).toBe('test-bucket.s3.eu-west-1.amazonaws.com');
      expect(url.pathname).toBe(`/${path}`);
      expect(url.searchParams.get('X-Amz-SignedHeaders')).toBe(
        'cache-control;content-length;content-type;host;if-none-match',
      );
      expect(url.searchParams.get('X-Amz-Expires')).toBe('300');
    } finally {
      storage.onModuleDestroy();
      env.restore();
    }
  });

  test('checks the stored object before recording image dimensions', async () => {
    const png = await sharp({ create: { width: 64, height: 48, channels: 3, background: 'red' } })
      .png()
      .toBuffer();
    const storage = new MediaStorage(new ConfigService({ MEDIA_BUCKET_NAME: 'test-bucket' }));
    const send = jest.spyOn(S3Client.prototype, 'send').mockImplementation(async (command) => {
      if (command instanceof HeadObjectCommand) {
        return { ContentLength: png.length, ContentType: 'image/png', ETag: '"test-etag"' };
      }
      expect(command).toBeInstanceOf(GetObjectCommand);
      expect((command as GetObjectCommand).input.IfMatch).toBe('"test-etag"');
      return { Body: { transformToByteArray: async () => png } };
    });

    try {
      await expect(storage.inspectUpload(path, 'image/png', png.length + 1)).rejects.toThrow('File size');
      expect(send).toHaveBeenCalledTimes(1);
      await expect(storage.inspectUpload(path, 'image/png', png.length)).resolves.toEqual({ width: 64, height: 48 });
    } finally {
      send.mockRestore();
      storage.onModuleDestroy();
    }
  });

  test('requires a bucket only when accessing media storage', () => {
    const storage = new MediaStorage(new ConfigService({ MEDIA_BUCKET_NAME: '' }));

    try {
      expect(() => storage.signUpload(path, 'image/png', 512)).toThrow(ServiceUnavailableException);
    } finally {
      storage.onModuleDestroy();
    }
  });
});
