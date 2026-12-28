import { Inject, Injectable, Logger } from '@nestjs/common';
import DeserializationException from '~/common/application/exception/deserialization.exception';
import { CacheHandlerInterface } from '~/common/domain/cache-handler.interface';
import { Id } from '~/common/domain/model/value-object/id';
import { MediaRepositoryInterface } from '~/media/domain/model/media/media.repository-interface';
import { MediaDto } from './dto/media.dto';
import { objectToMediaDto } from './dto/media.dto-deserializer';

@Injectable()
export class MediaDtoProvider {
  private readonly logger = new Logger(MediaDtoProvider.name);

  constructor(
    @Inject('MediaRepositoryInterface') private readonly repository: MediaRepositoryInterface,
    @Inject('CacheHandlerInterface') private readonly cache: CacheHandlerInterface,
  ) {}

  async getById(id: string): Promise<MediaDto> {
    const mediaId = Id.fromString(id);
    try {
      const cached = await this.cache.get(mediaId.toString(), MediaDto.name, MediaDto.version, objectToMediaDto);

      if (cached) return cached;
    } catch (error) {
      if (!(error instanceof DeserializationException)) throw error;
      this.logger.error(error);
    }

    const { dto } = await this.repository.findById(mediaId);
    await this.cache.set(dto);

    return dto;
  }

  async getByIds(ids: string[]): Promise<MediaDto[]> {
    if (!ids.length) return [];

    const uniqueIds = [...new Set(ids)];
    const cached = await this.cache.getMany(uniqueIds, MediaDto.name, MediaDto.version, objectToMediaDto);
    const byId = new Map<string, MediaDto>();
    const missing: Id[] = [];

    uniqueIds.forEach((id, index) => {
      const dto = cached[index];
      if (dto) byId.set(id, dto);
      else missing.push(Id.fromString(id));
    });

    if (missing.length) {
      const models = await this.repository.findByIds(missing);
      for (const { dto } of models) {
        await this.cache.set(dto);
        byId.set(dto.id, dto);
      }
    }

    return ids.flatMap((id) => byId.get(id) ?? []);
  }

  async list(page: number, perPage: number, userId?: Id): Promise<MediaDto[]> {
    const ids = await this.repository.listIds(page, perPage, userId);
    return this.getByIds(ids);
  }
}
