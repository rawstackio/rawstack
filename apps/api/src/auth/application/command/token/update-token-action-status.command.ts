import { ActionStatus } from '~/auth/domain/model/action-request/action-request.model';
import { BaseCommand } from '~/common/application/command/base.command';

export class UpdateTokenActionStatusCommand extends BaseCommand {
  constructor(
    public readonly id: string,
    public readonly status: ActionStatus,
  ) {
    super();
  }
}
