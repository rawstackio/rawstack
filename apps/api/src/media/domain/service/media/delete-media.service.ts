import * as dayjs from 'dayjs';
import { MediaRepositoryInterface } from '../../model/media/media.repository-interface';
import { MediaModel } from '../../model/media/media.model';

export class DeleteMediaService {
  constructor(private repository: MediaRepositoryInterface) {}

  async invoke(model: MediaModel): Promise<void> {
    model.delete(dayjs());

    await this.repository.persist(model);
  }
}
