import { CreateTokenRequest } from '~/auth/infrastructure/controller/token/request/create-token.request';
import { BaseCommand } from '~/common/application/command/base.command';

export class CreateTokenCommand extends BaseCommand {
  constructor(
    public readonly id: string,
    public readonly email: string,
    public readonly password?: string,
    public readonly refreshToken?: string,
    public readonly role?: string,
    public readonly invalidateTokens?: boolean,
  ) {
    super();
  }

  static fromRequest(id: string, request: CreateTokenRequest, refreshToken?: string): CreateTokenCommand {
    return new CreateTokenCommand(
      id,
      request.email.toLowerCase(),
      request.password,
      refreshToken ?? request.refreshToken,
      request?.role,
      request?.invalidateTokens,
    );
  }
}
