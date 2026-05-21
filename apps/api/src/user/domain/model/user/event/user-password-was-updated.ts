import { DomainEvent } from '~/common/domain/model/event/domain-event';
import { DtoInterface } from '~/common/application/query/dto/dto.interface';

export class UserPasswordWasUpdated extends DomainEvent {
  readonly eventName = 'user.user.passwordWasUpdated';

  constructor(entityId: string, occurredAt: Date, snapshot: DtoInterface) {
    super(entityId, occurredAt, snapshot, {
      id: entityId,
      updatedAt: occurredAt,
    });
  }
}
