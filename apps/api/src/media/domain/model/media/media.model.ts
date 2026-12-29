import { Dayjs } from 'dayjs';
import { DtoInterface } from '~/common/application/query/dto/dto.interface';
import { Id } from '~/common/domain/model/value-object/id';
import { DomainAbstractRoot } from '~/common/domain/domain-abstract-root';
import { MediaDto } from '~/common/application/query/media/dto/media.dto';
import { MediaWasCreated } from './event/media-was-created';
import { MediaWasUpdated } from './event/media-was-updated';
import { MediaWasDeleted } from './event/media-was-deleted';
import { ImageDimensions, MediaAssetModel } from '~/media/domain/model/media/media-asset.model';
import { UnprocessableEntityException } from '~/common/domain/exception/unprocessable-entity.exception';

export type MediaType = (typeof MediaModel.MEDIA_TYPES)[number];

export type MediaMimeType = (typeof MediaModel.MEDIA_MIME_TYPES)[number];

export class MediaModel extends DomainAbstractRoot {
  static readonly MAX_FILE_UPLOAD_SIZE_BYTES = 10 * 1024 * 1024;
  static readonly MAX_FILENAME_LENGTH = 180;

  static readonly MEDIA_TYPES = ['image', 'video', 'document', 'audio'] as const;
  static readonly MEDIA_MIME_TYPES = [
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
    'image/gif',
    'video/mp4',
    'video/webm',
    'application/pdf',
    'audio/mpeg',
  ] as const;

  private static readonly SAFE_FILENAME_PATTERN = `[a-z0-9_][a-z0-9_.-]{0,${MediaModel.MAX_FILENAME_LENGTH - 1}}`;
  static readonly MEDIA_PATH_PATTERN = new RegExp(
    `^${Id.UUID_PATTERN}/${Id.UUID_PATTERN}/${MediaModel.SAFE_FILENAME_PATTERN}$`,
    'i',
  );

  constructor(
    private readonly _internalId: number,
    private readonly _id: Id,
    private _title: string,
    private readonly _type: MediaType,
    private readonly _userId: Id,
    private readonly _createdAt: Dayjs,
    private _updatedAt: Dayjs,
    private _assets: MediaAssetModel[],
    private _deletedAt?: Dayjs,
  ) {
    super();
  }

  public get id(): Id {
    return this._id;
  }

  public get title(): string {
    return this._title;
  }

  public get userId(): Id {
    return this._userId;
  }

  public get createdAt(): Dayjs {
    return this._createdAt;
  }

  public get updatedAt(): Dayjs {
    return this._updatedAt;
  }

  public get deletedAt(): Dayjs | undefined {
    return this._deletedAt;
  }

  public get internalId(): number {
    return this._internalId;
  }

  public get type(): MediaType {
    return this._type;
  }

  public get assets(): MediaAssetModel[] {
    return this._assets;
  }

  static create(
    createdAt: Dayjs,
    id: Id,
    title: string,
    userId: Id,
    asset: { id: Id; path: string; fileSize: number; mimeType: MediaMimeType; dimensions?: ImageDimensions },
  ): MediaModel {
    MediaModel.validatePathMatchesMimeType(asset.path, asset.mimeType);
    const type = MediaModel.deriveMediaType(asset.mimeType);

    const assetModel = new MediaAssetModel(
      asset.id,
      asset.path,
      asset.fileSize,
      asset.mimeType,
      createdAt,
      type === 'image' ? asset.dimensions : undefined,
    );
    const media = new MediaModel(0, id, title, type, userId, createdAt, createdAt, [assetModel]);

    media.apply(new MediaWasCreated(id.toString(), createdAt.toDate(), media.getDto(), title, userId.toString()));

    return media;
  }

  update(updatedAt: Dayjs, title: string): void {
    this._title = title;
    this._updatedAt = updatedAt;

    this.apply(
      new MediaWasUpdated(this._id.toString(), this._updatedAt.toDate(), this.dto, title, this._userId.toString()),
    );
  }

  removeAsset(id: Id, removedAt: Dayjs): void {
    const remaining = this._assets.filter((asset) => !asset.id.equals(id));
    if (remaining.length === this._assets.length) return;
    if (!remaining.length) {
      this.delete(removedAt);
      return;
    }

    this._assets = remaining;
    this.update(removedAt, this._title);
  }

  delete(deletedAt: Dayjs): MediaModel {
    this._deletedAt = deletedAt;

    this.apply(new MediaWasDeleted(this._id.toString(), deletedAt.toDate(), this.dto, this._userId.toString()));

    return this;
  }

  public get dto(): MediaDto {
    return new MediaDto(
      this._id.toString(),
      this._userId.toString(),
      this._title,
      this._type,
      this.assets.map((asset) => ({
        id: asset.id.toString(),
        path: asset.path,
        createdAt: asset.createdAt.toDate(),
        fileSize: asset.fileSize,
        mimeType: asset.mimeType,
        width: asset.dimensions?.width ?? null,
        height: asset.dimensions?.height ?? null,
      })),
      this._createdAt.toDate(),
      this._updatedAt.toDate(),
    );
  }

  getDto(): DtoInterface {
    return this.dto;
  }

  isDeleted(): boolean {
    return !!this._deletedAt;
  }

  static MIME_TO_TYPE_MAP: Record<MediaMimeType, MediaType> = {
    'video/mp4': 'video',
    'video/webm': 'video',
    'image/jpeg': 'image',
    'image/jpg': 'image',
    'image/png': 'image',
    'image/webp': 'image',
    'image/gif': 'image',
    'application/pdf': 'document',
    'audio/mpeg': 'audio',
  };

  static MIME_TO_EXTENSIONS_MAP: Record<MediaMimeType, string[]> = {
    'video/mp4': ['.mp4'],
    'video/webm': ['.webm'],
    'image/jpeg': ['.jpeg', '.jpg'],
    'image/jpg': ['.jpg', '.jpeg'],
    'image/png': ['.png'],
    'image/webp': ['.webp'],
    'image/gif': ['.gif'],
    'application/pdf': ['.pdf'],
    'audio/mpeg': ['.mp3', '.mpeg'],
  };

  static deriveMediaType(mimeType: MediaMimeType): MediaType {
    return MediaModel.MIME_TO_TYPE_MAP[mimeType];
  }

  static sanitizeUploadName(name: string): string {
    const sanitized = name
      .trim()
      .replace(/[^a-zA-Z0-9._-]+/g, '-')
      .replace(/^[.-]+/, '');
    if (!sanitized) throw new UnprocessableEntityException('File name must contain a valid character');
    return sanitized;
  }

  static assertOwnedMediaPath(path: string, userId: Id): void {
    if (!MediaModel.MEDIA_PATH_PATTERN.test(path) || !path.startsWith(`${userId}/`)) {
      throw new UnprocessableEntityException('Path must be an upload key issued for the current user');
    }
  }

  static validatePathMatchesMimeType(path: string, mimeType: MediaMimeType): void {
    const extensionIndex = path.lastIndexOf('.');
    const extension = extensionIndex < 0 ? '' : path.slice(extensionIndex).toLowerCase();
    const allowedExtensions = MediaModel.MIME_TO_EXTENSIONS_MAP[mimeType];

    if (
      !Object.prototype.hasOwnProperty.call(MediaModel.MIME_TO_EXTENSIONS_MAP, mimeType) ||
      !allowedExtensions.includes(extension)
    ) {
      throw new UnprocessableEntityException(
        `File extension "${extension}" does not match mime type "${mimeType}". Expected one of: ${allowedExtensions.join(', ')}`,
      );
    }
  }
}
