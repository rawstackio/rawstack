import { Dayjs } from 'dayjs';
import { TokenModelType } from '../token.model';
import { DomainEvent } from '~/common/domain/model/event/domain-event';

export class TokenWasCreated extends DomainEvent {
  readonly eventName = 'auth.token.wasCreated';

  constructor(
    entityId: string,
    occurredAt: Date,
    userId: string,
    expiresAt: Dayjs,
    type: TokenModelType,
    email?: string,
    token?: string,
  ) {
    super(entityId, occurredAt, null, {
      id: entityId,
      userId: userId,
      createdAt: occurredAt,
      expiresAt: expiresAt.toDate(),
      type,
      email,
      token,
    });
  }
}
