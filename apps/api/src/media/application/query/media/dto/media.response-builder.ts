import { Injectable } from '@nestjs/common';
import { MediaDtoProvider } from '~/common/application/query/media/media.dto-provider';
import { EntityNotFoundException } from '~/common/domain/exception/entity-not-found.exception';
import { Id } from '~/common/domain/model/value-object/id';
import { MediaResponseDto } from './media.response-dto';

@Injectable()
export class MediaResponseBuilder {
  constructor(private readonly dtoProvider: MediaDtoProvider) {}

  async build(id: string, userId: Id): Promise<MediaResponseDto> {
    const media = await this.dtoProvider.getById(id);

    if (media.userId !== userId.toString()) throw new EntityNotFoundException('Media not found');

    return { item: media };
  }
}
