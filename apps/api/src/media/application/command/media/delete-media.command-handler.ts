import { UserRoles } from '~/common/domain/enum/user-roles';
import { ForbiddenException } from '~/common/domain/exception/forbidden.exception';
import { Inject } from '@nestjs/common';
import { MediaRepositoryInterface } from '~/media/domain/model/media/media.repository-interface';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { DeleteMediaCommand } from './delete-media.command';
import { DeleteMediaService } from '~/media/domain/service/media/delete-media.service';
import { UnauthorizedException } from '~/common/domain/exception/unauthorized.exception';
import { LoggedInUserProvider } from '~/common/infrastructure/security/provider/logged-in-user.provider';
import { Id } from '~/common/domain/model/value-object/id';

@CommandHandler(DeleteMediaCommand)
export class DeleteMediaCommandHandler implements ICommandHandler<DeleteMediaCommand> {
  constructor(
    private service: DeleteMediaService,
    private actorProvider: LoggedInUserProvider,
    @Inject('MediaRepositoryInterface') private readonly repository: MediaRepositoryInterface,
  ) {}

  async execute(command: DeleteMediaCommand): Promise<void> {
    const actor = this.actorProvider.getLoggedInUser();
    if (!actor) {
      throw new UnauthorizedException('Unauthorized');
    }

    const mediaId = Id.fromString(command.id);
    const isAdmin = actor.roles.includes(UserRoles.Admin);
    if (command.assetId) {
      if (!isAdmin) throw new ForbiddenException('Only administrators can delete a single media asset');
      await this.repository.softDeleteAsset(mediaId, Id.fromString(command.assetId));
      return;
    }

    const media = await this.repository.findById(mediaId, isAdmin ? undefined : actor.id);
    await this.service.invoke(media);
  }
}
