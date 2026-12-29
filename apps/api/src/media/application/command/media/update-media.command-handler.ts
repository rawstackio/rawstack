import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { UpdateMediaCommand } from './update-media.command';
import { UpdateMediaService } from '~/media/domain/service/media/update-media.service';
import { Id } from '~/common/domain/model/value-object/id';
import { UnauthorizedException } from '~/common/domain/exception/unauthorized.exception';
import { LoggedInUserProvider } from '~/common/infrastructure/security/provider/logged-in-user.provider';

@CommandHandler(UpdateMediaCommand)
export class UpdateMediaCommandHandler implements ICommandHandler<UpdateMediaCommand> {
  constructor(
    private readonly service: UpdateMediaService,
    private readonly actorProvider: LoggedInUserProvider,
  ) {}

  async execute(command: UpdateMediaCommand): Promise<void> {
    const actor = this.actorProvider.getLoggedInUser();
    if (!actor) throw new UnauthorizedException('Unauthorized');

    await this.service.invoke(Id.fromString(command.id), actor.id, command.title);
  }
}
