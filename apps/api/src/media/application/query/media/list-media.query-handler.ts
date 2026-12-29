import { UserRoles } from '~/common/domain/enum/user-roles';
import { ForbiddenException } from '~/common/domain/exception/forbidden.exception';
import { UnauthorizedException } from '~/common/domain/exception/unauthorized.exception';
import { LoggedInUserProvider } from '~/common/infrastructure/security/provider/logged-in-user.provider';
import { QueryHandler } from '@nestjs/cqrs';
import { ListMediaQuery } from './list-media.query';
import { MediaCollectionResponseDto } from './dto/media-collection.response.dto';
import { MediaCollectionResponseBuilder } from './dto/media-collection.response-builder';

@QueryHandler(ListMediaQuery)
export class ListMediaQueryHandler {
  constructor(
    private readonly responseBuilder: MediaCollectionResponseBuilder,
    private readonly actorProvider: LoggedInUserProvider,
  ) {}

  async execute(query: ListMediaQuery): Promise<MediaCollectionResponseDto> {
    const actor = this.actorProvider.getLoggedInUser();
    if (!actor) throw new UnauthorizedException('Unauthorized');

    if (query.scope === 'all' && !actor.roles.includes(UserRoles.Admin)) {
      throw new ForbiddenException('Only administrators can list media across accounts');
    }

    return this.responseBuilder.build(query.scope === 'all' ? undefined : actor.id, query.page, query.perPage);
  }
}
