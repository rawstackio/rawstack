import type { UserIncluded } from './user.response-dto';
import { UserDto } from '../../../../../common/application/query/user/dto/user.dto';
import { CollectionResponseDtoInterface } from '../../../../../common/application/query/dto/collection-response-dto.interface';

export type UserCollectionResponseDto = CollectionResponseDtoInterface<UserDto> & { included: UserIncluded };
