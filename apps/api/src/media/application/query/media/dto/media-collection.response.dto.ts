import type { CollectionResponseDtoInterface } from '~/common/application/query/dto/collection-response-dto.interface';
import type { DtoInterface } from '~/common/application/query/dto/dto.interface';
import type { MediaDto } from '~/common/application/query/media/dto/media.dto';

type MediaItemDto = Omit<MediaDto, keyof DtoInterface> & { ownerEmail?: string | null };
export type MediaCollectionResponseDto = CollectionResponseDtoInterface<MediaItemDto>;
