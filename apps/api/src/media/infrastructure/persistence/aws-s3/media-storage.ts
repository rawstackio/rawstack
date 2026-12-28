import {
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
  S3ServiceException,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Injectable, OnModuleDestroy, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as sharp from 'sharp';
import { UnprocessableEntityException } from '~/common/domain/exception/unprocessable-entity.exception';
import { MediaMimeType, MediaModel } from '~/media/domain/model/media/media.model';
import type { ImageTransform } from '~/media/infrastructure/controller/file-access/request/image-transform.request';
import type { ImageDimensions } from '~/media/domain/model/media/media-asset.model';

export const MEDIA_URL_TTL_SECONDS = 300;
export const MEDIA_CACHE_CONTROL = 'public, max-age=60, s-maxage=60, stale-if-error=0';

@Injectable()
export class MediaStorage implements OnModuleDestroy {
  private readonly bucket?: string;
  private readonly publicBaseUrl?: string;
  private readonly client: S3Client;

  constructor(config: ConfigService) {
    this.bucket = config.get<string>('MEDIA_BUCKET_NAME')?.trim();
    this.publicBaseUrl = config.get<string>('MEDIA_PUBLIC_URL')?.trim();
    const endpoint = config.get<string>('MEDIA_S3_ENDPOINT')?.trim() || undefined;

    this.client = new S3Client({
      region: config.get<string>('MEDIA_S3_REGION') || config.get<string>('AWS_REGION') || 'us-east-1',
      endpoint,
      forcePathStyle: Boolean(endpoint),
      requestChecksumCalculation: 'WHEN_REQUIRED',
    });
  }

  onModuleDestroy(): void {
    this.client.destroy();
  }

  signUpload(path: string, mimeType: MediaMimeType, fileSize: number): Promise<string> {
    return getSignedUrl(
      this.client,
      new PutObjectCommand({
        Bucket: this.requireBucket(),
        Key: path,
        ContentType: mimeType,
        ContentLength: fileSize,
        CacheControl: MEDIA_CACHE_CONTROL,
        IfNoneMatch: '*',
      }),
      {
        expiresIn: MEDIA_URL_TTL_SECONDS,
        signableHeaders: new Set(['cache-control', 'content-type', 'content-length', 'if-none-match']),
      },
    );
  }

  signDownload(path: string): Promise<string> {
    return getSignedUrl(
      this.client,
      new GetObjectCommand({
        Bucket: this.requireBucket(),
        Key: path,
        ResponseContentDisposition: 'attachment',
        ResponseCacheControl: 'private, no-store',
      }),
      { expiresIn: MEDIA_URL_TTL_SECONDS },
    );
  }

  imageTransformUrl(path: string, transform: ImageTransform): string {
    if (!this.publicBaseUrl) throw new ServiceUnavailableException('Public image resizing is not configured');

    const base = `${this.publicBaseUrl.replace(/\/+$/, '')}/`;
    const url = new URL(path, base);
    const parameters = {
      w: transform.width,
      h: transform.height,
      fit: transform.fit,
      q: transform.quality,
      format: transform.format,
    };
    for (const [key, value] of Object.entries(parameters)) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }
    return url.toString();
  }

  async inspectUpload(path: string, mimeType: MediaMimeType, fileSize: number): Promise<ImageDimensions | undefined> {
    const object = { Bucket: this.requireBucket(), Key: path };
    let upload;
    try {
      upload = await this.client.send(new HeadObjectCommand(object));
    } catch (error) {
      if (error instanceof S3ServiceException && error.$metadata.httpStatusCode === 404) {
        throw new UnprocessableEntityException('Upload the file before registering it');
      }
      throw error;
    }

    if (fileSize !== upload.ContentLength || mimeType !== upload.ContentType) {
      throw new UnprocessableEntityException('File size and MIME type must match the uploaded object');
    }

    if (MediaModel.deriveMediaType(mimeType) !== 'image') return undefined;

    const image = await this.client.send(new GetObjectCommand({ ...object, IfMatch: upload.ETag }));
    const bytes = await image.Body?.transformToByteArray();
    if (!bytes?.length) throw new UnprocessableEntityException('Uploaded image is empty');
    const metadata = await sharp(bytes)
      .metadata()
      .catch(() => undefined);
    const expectedFormat = mimeType === 'image/jpg' ? 'jpeg' : mimeType.slice('image/'.length);
    const dimensions = metadata?.autoOrient;

    if (metadata?.format !== expectedFormat || !dimensions?.width || !dimensions.height) {
      throw new UnprocessableEntityException('Uploaded image is invalid or does not match its MIME type');
    }

    return { width: dimensions.width, height: dimensions.height };
  }

  requireBucket(): string {
    if (!this.bucket) throw new ServiceUnavailableException('Media storage is not configured');
    return this.bucket;
  }
}
