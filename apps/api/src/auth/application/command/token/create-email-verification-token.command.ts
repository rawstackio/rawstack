import { BaseCommand } from '~/common/application/command/base.command';

export class CreateEmailVerificationTokenCommand extends BaseCommand {
  constructor(
    public readonly id: string,
    public readonly userId: string,
    public readonly unverifiedEmail: string,
  ) {
    super();
  }
}
