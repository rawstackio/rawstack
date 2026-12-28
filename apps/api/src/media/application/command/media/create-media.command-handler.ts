import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { UnauthorizedException } from '~/common/domain/exception/unauthorized.exception';
import { Id } from '~/common/domain/model/value-object/id';
import { LoggedInUserProvider } from '~/common/infrastructure/security/provider/logged-in-user.provider';
import { MediaModel } from '~/media/domain/model/media/media.model';
import { CreateMediaService } from '~/media/domain/service/media/create-media.service';
import { MediaStorage } from '~/media/infrastructure/persistence/aws-s3/media-storage';
import { CreateMediaCommand } from './create-media.command';

@CommandHandler(CreateMediaCommand)
export class CreateMediaCommandHandler implements ICommandHandler<CreateMediaCommand> {
  constructor(
    private readonly service: CreateMediaService,
    private readonly actorProvider: LoggedInUserProvider,
    private readonly storage: MediaStorage,
  ) {}

  async execute(command: CreateMediaCommand): Promise<void> {
    const actor = this.actorProvider.getLoggedInUser();
    if (!actor) throw new UnauthorizedException('Unauthorized');

    const { path, mimeType, fileSize } = command;
    MediaModel.assertOwnedMediaPath(path, actor.id);
    MediaModel.validatePathMatchesMimeType(path, mimeType);

    const dimensions = await this.storage.inspectUpload(path, mimeType, fileSize);
    await this.service.invoke(Id.fromString(command.id), command.title, actor.id, {
      id: Id.create(),
      path,
      fileSize,
      mimeType,
      dimensions,
    });
  }
}
