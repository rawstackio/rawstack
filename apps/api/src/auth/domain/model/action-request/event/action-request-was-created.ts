import { DomainEvent } from '~/common/domain/model/event/domain-event';
import {
  ActionDataSerialized,
  ActionType,
  ActionStatus,
} from '~/auth/domain/model/action-request/action-request.model';

export class ActionRequestWasCreated extends DomainEvent {
  readonly eventName = 'auth.actionRequest.wasCreated';

  constructor(
    entityId: string,
    occurredAt: Date,
    action: ActionType,
    status: ActionStatus,
    data: ActionDataSerialized,
  ) {
    super(entityId, occurredAt, null, {
      action,
      status,
      data,
    });
  }
}
