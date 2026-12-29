import type { DtoInterface } from '~/common/application/query/dto/dto.interface';
import type { MediaMimeType, MediaType } from '~/media/domain/model/media/media.model';

export interface MediaAssetDto {
  id: string;
  path: string;
  createdAt: Date;
  fileSize: number;
  mimeType: MediaMimeType;
  width: number | null;
  height: number | null;
}

export class MediaDto implements DtoInterface {
  public static readonly version = 1;

  constructor(
    public readonly id: string,
    public readonly userId: string,
    public readonly title: string,
    public readonly type: MediaType,
    public readonly assets: MediaAssetDto[],
    public readonly createdAt: Date,
    public readonly updatedAt: Date,
  ) {}

  getId(): string {
    return this.id;
  }

  getVersion(): number {
    return MediaDto.version;
  }
}
