import * as dayjs from 'dayjs';
import { Id } from '~/common/domain/model/value-object/id';
import { MediaRepositoryInterface } from '../../model/media/media.repository-interface';

export class UpdateMediaService {
  constructor(private readonly repository: MediaRepositoryInterface) {}

  async invoke(id: Id, userId: Id, title: string): Promise<void> {
    const media = await this.repository.findById(id, userId);
    media.update(dayjs(), title);
    await this.repository.persist(media);
  }
}
