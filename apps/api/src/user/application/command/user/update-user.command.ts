import { UpdateUserRequest } from '~/user/infrastructure/controller/user/request/update-user.request';
import { UserRoles } from '~/common/domain/enum/user-roles';
import { BaseCommand } from '~/common/application/command/base.command';

export class UpdateUserCommand extends BaseCommand {
  constructor(
    public readonly id: string,
    public readonly email?: string,
    public readonly password?: string,
    public readonly roles?: UserRoles[],
    public readonly mediaId?: string | null,
  ) {
    super();
  }

  static fromRequest(id: string, dto: UpdateUserRequest): UpdateUserCommand {
    return new UpdateUserCommand(id, dto.email?.toLowerCase(), dto.password, dto.roles, dto.mediaId);
  }
}
