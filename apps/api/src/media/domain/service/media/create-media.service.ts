import * as dayjs from 'dayjs';
import { MediaRepositoryInterface } from '../../model/media/media.repository-interface';
import { MediaMimeType, MediaModel } from '../../model/media/media.model';
import type { ImageDimensions } from '../../model/media/media-asset.model';
import { Id } from '~/common/domain/model/value-object/id';

export class CreateMediaService {
  constructor(private repository: MediaRepositoryInterface) {}

  async invoke(
    id: Id,
    title: string,
    userId: Id,
    asset: { id: Id; path: string; fileSize: number; mimeType: MediaMimeType; dimensions?: ImageDimensions },
  ): Promise<void> {
    const dateNow = dayjs();
    const mediaModel = MediaModel.create(dateNow, id, title, userId, asset);

    await this.repository.persist(mediaModel);
  }
}
