import { DomainEvent } from '~/common/domain/model/event/domain-event';
import { DtoInterface } from '~/common/application/query/dto/dto.interface';

export class UserUnverifiedEmailWasSet extends DomainEvent {
  readonly eventName = 'user.user.unverifiedEmailWasSet';

  constructor(entityId: string, occurredAt: Date, snapshot: DtoInterface, unverifiedEmail: string) {
    super(entityId, occurredAt, snapshot, {
      id: entityId,
      unverifiedEmail,
      updatedAt: occurredAt,
    });
  }
}
