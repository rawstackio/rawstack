import { BaseCommand } from '~/common/application/command/base.command';

export class DeleteUserCommand extends BaseCommand {
  constructor(public readonly id: string) {
    super();
  }
}
