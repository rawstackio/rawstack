import { MediaDtoProvider } from '~/common/application/query/media/media.dto-provider';
import { getAvatarAssets } from '~/user/application/avatar-assets';
import { UnprocessableEntityException } from '~/common/domain/exception/unprocessable-entity.exception';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { UpdateUserCommand } from './update-user.command';
import { UpdateUserService } from '~/user/domain/service/user/update-user.service';
import { LoggedInUserProvider } from '~/common/infrastructure/security/provider/logged-in-user.provider';
import { UnauthorizedException } from '~/common/domain/exception/unauthorized.exception';
import { Id } from '~/common/domain/model/value-object/id';
import { Email } from '~/common/domain/model/value-object/email';

@CommandHandler(UpdateUserCommand)
export class UpdateUserCommandHandler implements ICommandHandler<UpdateUserCommand> {
  constructor(
    private readonly service: UpdateUserService,
    private readonly actorProvider: LoggedInUserProvider,
    private readonly mediaDtoProvider: MediaDtoProvider,
  ) {}

  async execute(command: UpdateUserCommand): Promise<void> {
    const { id, password, email, roles, mediaId } = command;

    const actor = this.actorProvider.getLoggedInUser();
    if (!actor) {
      throw new UnauthorizedException('Unauthorized');
    }

    if (mediaId) {
      const [media] = await this.mediaDtoProvider.getByIds([mediaId]);
      if (!media || !getAvatarAssets(media, id).length) {
        throw new UnprocessableEntityException(
          'mediaId must reference an active image owned by this user and up to 40 megapixels',
        );
      }
    }

    await this.service.invoke(
      actor,
      new Id(id),
      email ? new Email(email) : undefined,
      password,
      roles,
      mediaId == null ? mediaId : new Id(mediaId),
    );
  }
}
