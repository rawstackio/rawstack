import type { MediaDto } from '~/common/application/query/media/dto/media.dto';
import { UserDto } from '../../../../../common/application/query/user/dto/user.dto';
import { ItemResponseDtoInterface } from '../../../../../common/application/query/dto/item-response-dto.interface';

export type UserIncluded = { media: Record<string, MediaDto> };

export type UserResponseDto = ItemResponseDtoInterface<UserDto> & { included: UserIncluded };
