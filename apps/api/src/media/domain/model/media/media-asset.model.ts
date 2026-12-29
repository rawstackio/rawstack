import { Id } from '~/common/domain/model/value-object/id';
import { Dayjs } from 'dayjs';
import { MediaMimeType } from '~/media/domain/model/media/media.model';

export type ImageDimensions = { width: number; height: number };

export class MediaAssetModel {
  constructor(
    private readonly _id: Id,
    private readonly _path: string,
    private readonly _fileSize: number,
    private readonly _mimeType: MediaMimeType,
    private readonly _createdAt: Dayjs,
    public readonly dimensions?: ImageDimensions,
  ) {}

  public get id(): Id {
    return this._id;
  }

  public get path(): string {
    return this._path;
  }

  public get fileSize(): number {
    return this._fileSize;
  }

  public get mimeType(): MediaMimeType {
    return this._mimeType;
  }

  public get createdAt(): Dayjs {
    return this._createdAt;
  }
}
