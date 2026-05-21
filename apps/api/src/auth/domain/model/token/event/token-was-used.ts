import { TokenModelType } from '../token.model';
import { DomainEvent } from '~/common/domain/model/event/domain-event';

export class TokenWasUsed extends DomainEvent {
  readonly eventName = 'auth.token.wasUsed';

  constructor(entityId: string, occurredAt: Date, userId: string, type: TokenModelType) {
    super(entityId, occurredAt, null, {
      entityId,
      userId,
      createdAt: occurredAt,
      type,
    });
  }
}
