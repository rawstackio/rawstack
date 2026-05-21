import { CreateUserRequest } from '~/user/infrastructure/controller/user/request/create-user.request';
import { UserRoles } from '~/common/domain/enum/user-roles';
import { BaseCommand } from '~/common/application/command/base.command';

export class CreateUserCommand extends BaseCommand {
  constructor(
    public readonly id: string,
    public readonly email: string,
    public readonly password: string | undefined,
    public readonly roles: UserRoles[] = [],
    public readonly requestId?: string,
  ) {
    super();
  }

  static fromRequest(id: string, dto: CreateUserRequest, requestId?: string): CreateUserCommand {
    return new CreateUserCommand(id, dto.email.toLowerCase(), dto.password, [], requestId);
  }
}
