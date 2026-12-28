import { Id } from '~/common/domain/model/value-object/id';
import { MediaMimeType, MediaModel } from './media.model';

export interface MediaRepositoryInterface {
  persist(media: MediaModel): Promise<MediaModel>;
  listIds(page: number, perPage: number, userId?: Id): Promise<string[]>;
  count(userId?: Id): Promise<number>;
  findById(id: Id, userId?: Id): Promise<MediaModel>;
  findByIds(ids: Id[]): Promise<MediaModel[]>;
  softDeleteAsset(mediaId: Id, assetId: Id): Promise<void>;
  findAssetMimeType(path: string, userId: Id): Promise<MediaMimeType | null>;
}
