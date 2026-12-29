import { LoggedInUserProvider } from '~/common/infrastructure/security/provider/logged-in-user.provider';
import { UserRoles } from '~/common/domain/enum/user-roles';
import { ForbiddenException } from '~/common/domain/exception/forbidden.exception';
import { QueryHandler } from '@nestjs/cqrs';
import { ListUsersQuery } from './list-users.query';
import { UserCollectionResponseDto } from './dto/user-collection.response-dto';
import { UserCollectionResponseBuilder } from './dto/user-collection.response-builder';

@QueryHandler(ListUsersQuery)
export class ListUsersQueryHandler {
  constructor(
    private readonly responseBuilder: UserCollectionResponseBuilder,
    private readonly actorProvider: LoggedInUserProvider,
  ) {}

  async execute(query: ListUsersQuery): Promise<UserCollectionResponseDto> {
    if (!this.actorProvider.getLoggedInUser()?.roles.includes(UserRoles.Admin)) {
      throw new ForbiddenException('Only administrators can list users');
    }
    return this.responseBuilder.build(
      query.page,
      query.perPage,
      query.q,
      query.role,
      query.orderBy,
      query.order,
      query.hasAvatar,
    );
  }
}
