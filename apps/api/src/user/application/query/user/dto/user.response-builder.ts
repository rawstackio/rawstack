import { MediaDto } from '~/common/application/query/media/dto/media.dto';
import { MediaDtoProvider } from '~/common/application/query/media/media.dto-provider';
import { getAvatarAssets } from '~/user/application/avatar-assets';
import { UserDto } from '~/common/application/query/user/dto/user.dto';
import { Injectable } from '@nestjs/common';
import { UserDtoProvider } from '~/common/application/query/user/user.dto-provider';
import type { UserIncluded, UserResponseDto } from './user.response-dto';

@Injectable()
export class UserResponseBuilder {
  constructor(
    private readonly dtoProvider: UserDtoProvider,
    private readonly mediaDtoProvider: MediaDtoProvider,
  ) {}

  async build(id: string): Promise<UserResponseDto> {
    const item = await this.dtoProvider.getById(id);
    const included = await this.buildIncluded([item]);
    return { item, included };
  }

  async buildIncluded(users: UserDto[]): Promise<UserIncluded> {
    const ids = [...new Set(users.flatMap(({ mediaId }) => (mediaId ? [mediaId] : [])))];
    const media = await this.mediaDtoProvider.getByIds(ids);
    const avatars = new Map(media.map((dto) => [dto.id, dto]));
    const included: UserIncluded = { media: {} };

    for (const user of users) {
      if (!user.mediaId) continue;
      const avatar = avatars.get(user.mediaId);
      const assets = avatar ? getAvatarAssets(avatar, user.id) : [];
      if (!avatar || !assets.length) {
        user.mediaId = null;
        continue;
      }
      const { id, userId, title, type, createdAt, updatedAt } = avatar;
      included.media[id] = new MediaDto(id, userId, title, type, assets, createdAt, updatedAt);
    }
    return included;
  }
}
