import { DomainEvent } from '~/common/domain/model/event/domain-event';
import { DtoInterface } from '~/common/application/query/dto/dto.interface';

export class UserEmailWasVerified extends DomainEvent {
  readonly eventName = 'user.user.emailWasVerified';

  constructor(entityId: string, occurredAt: Date, snapshot: DtoInterface, email: string) {
    super(entityId, occurredAt, snapshot, {
      id: entityId,
      email,
      updatedAt: occurredAt,
    });
  }
}
