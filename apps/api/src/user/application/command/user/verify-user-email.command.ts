import { BaseCommand } from '~/common/application/command/base.command';

export class VerifyUserEmailCommand extends BaseCommand {
  constructor(
    public readonly id: string,
    public readonly email: string,
  ) {
    super();
  }
}
