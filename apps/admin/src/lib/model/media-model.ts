import dayjs, { Dayjs } from 'dayjs';
import type { Media, MediaAsset, MediaDto, MediaMimeType } from '@rawstack/api-client';
import { mediaUrls } from '@/lib/media/urls';

export type MediaType = Media['type'];

export class MediaAssetModel {
  public readonly dateCreated: Dayjs;
  public readonly publicUrl: string | null;
  public readonly previewUrl: string | null;

  constructor(
    public readonly id: string,
    public readonly path: string,
    public readonly fileSize: number,
    public readonly mimeType: MediaMimeType,
    dateCreated: string,
    public readonly width: number | null = null,
    public readonly height: number | null = null,
  ) {
    this.dateCreated = dayjs(dateCreated);
    const urls = mediaUrls({ path, mimeType });
    this.publicUrl = urls.publicUrl;
    this.previewUrl = urls.previewUrl;
  }

  get dimensions(): { width: number; height: number } | null {
    return this.width && this.height ? { width: this.width, height: this.height } : null;
  }

  /** "JPEG", "PDF" — the subtype of the MIME type, upper-cased. */
  get format(): string | undefined {
    return this.mimeType.split('/')[1]?.toUpperCase();
  }

  get isImage(): boolean {
    return this.mimeType.startsWith('image/');
  }

  static createFromApiAsset(asset: MediaAsset): MediaAssetModel {
    return new MediaAssetModel(
      asset.id,
      asset.path,
      asset.fileSize,
      asset.mimeType,
      asset.createdAt,
      asset.width,
      asset.height,
    );
  }
}

export default class MediaModel {
  public readonly dateCreated: Dayjs;
  public readonly dateUpdated: Dayjs;

  constructor(
    public readonly id: string,
    public readonly userId: string,
    public readonly title: string,
    public readonly type: MediaType,
    public readonly assets: MediaAssetModel[],
    dateCreated: string,
    dateUpdated: string,
    public readonly ownerEmail?: string | null,
  ) {
    this.dateCreated = dayjs(dateCreated);
    this.dateUpdated = dayjs(dateUpdated);
  }

  /** The first asset: the one shown for the media item (e.g. a user's avatar). */
  get primaryAsset(): MediaAssetModel | undefined {
    return this.assets[0];
  }

  get previewUrl(): string | undefined {
    return this.primaryAsset?.previewUrl ?? undefined;
  }

  /** The uploader's email when the API included it, otherwise their user ID. */
  get owner(): string {
    return this.ownerEmail ?? this.userId;
  }

  static createFromApiMedia(media: Media | MediaDto): MediaModel {
    return new MediaModel(
      media.id,
      media.userId,
      media.title,
      media.type,
      media.assets.map((asset) => MediaAssetModel.createFromApiAsset(asset)),
      media.createdAt,
      media.updatedAt,
      'ownerEmail' in media ? media.ownerEmail : undefined,
    );
  }
}
