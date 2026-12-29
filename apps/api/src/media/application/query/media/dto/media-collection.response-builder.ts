import { MediaDtoProvider } from '~/common/application/query/media/media.dto-provider';
import { UserDtoProvider } from '~/common/application/query/user/user.dto-provider';
import { Inject, Injectable } from '@nestjs/common';
import { Id } from '~/common/domain/model/value-object/id';
import { MediaRepositoryInterface } from '~/media/domain/model/media/media.repository-interface';
import {
  PAGINATION_DEFAULT_PAGE,
  PAGINATION_DEFAULT_PER_PAGE,
} from '~/common/application/query/dto/pagination-dto.interface';
import { MediaCollectionResponseDto } from './media-collection.response.dto';

@Injectable()
export class MediaCollectionResponseBuilder {
  constructor(
    @Inject('MediaRepositoryInterface') private readonly repository: MediaRepositoryInterface,
    private readonly dtoProvider: MediaDtoProvider,
    private readonly userDtoProvider: UserDtoProvider,
  ) {}

  async build(
    userId: Id | undefined,
    page = PAGINATION_DEFAULT_PAGE,
    perPage = PAGINATION_DEFAULT_PER_PAGE,
  ): Promise<MediaCollectionResponseDto> {
    const [media, totalItems] = await Promise.all([
      this.dtoProvider.list(page, perPage, userId),
      this.repository.count(userId),
    ]);

    let items: MediaCollectionResponseDto['items'] = media;
    if (!userId && media.length) {
      const ids = [...new Set(media.map((item) => item.userId))];

      const users = await this.userDtoProvider.getByIds(ids);
      const owners = new Map(users.map(({ id, email }) => [id, email]));
      items = media.map((item) => ({ ...item, ownerEmail: owners.get(item.userId) ?? null }));
    }

    return {
      items,
      meta: { pagination: { page, perPage, totalItems } },
    };
  }
}
