import { UnauthorizedException } from '~/common/domain/exception/unauthorized.exception';
import { LoggedInUserProvider } from '~/common/infrastructure/security/provider/logged-in-user.provider';
import { QueryHandler } from '@nestjs/cqrs';
import { GetMediaQuery } from './get-media.query';
import { MediaResponseDto } from './dto/media.response-dto';
import { MediaResponseBuilder } from './dto/media.response-builder';

@QueryHandler(GetMediaQuery)
export class GetMediaQueryHandler {
  constructor(
    private readonly responseBuilder: MediaResponseBuilder,
    private readonly actorProvider: LoggedInUserProvider,
  ) {}

  async execute(query: GetMediaQuery): Promise<MediaResponseDto> {
    const actor = this.actorProvider.getLoggedInUser();
    if (!actor) throw new UnauthorizedException('Unauthorized');

    return this.responseBuilder.build(query.id, actor.id);
  }
}
