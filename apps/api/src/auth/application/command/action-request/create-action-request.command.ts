import { BaseCommand } from '~/common/application/command/base.command';

export class CreateActionRequestCommand extends BaseCommand {
  constructor(
    public readonly id: string,
    public readonly token: string,
  ) {
    super();
  }
}
