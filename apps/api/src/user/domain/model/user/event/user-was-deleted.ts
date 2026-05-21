import { DomainEvent } from '~/common/domain/model/event/domain-event';
import { DtoInterface } from '~/common/application/query/dto/dto.interface';

export class UserWasDeleted extends DomainEvent {
  readonly eventName = 'user.user.wasDeleted';

  constructor(entityId: string, occurredAt: Date, snapshot: DtoInterface) {
    super(entityId, occurredAt, snapshot, {
      id: entityId,
      deletedAt: occurredAt,
    });
  }
}
