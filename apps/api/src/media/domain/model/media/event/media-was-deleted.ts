import { DomainEvent } from '~/common/domain/model/event/domain-event';
import { DtoInterface } from '~/common/application/query/dto/dto.interface';

export class MediaWasDeleted extends DomainEvent {
  public readonly eventName = 'media.media.wasDeleted';

  constructor(
    entityId: string,
    occurredAt: Date,
    snapshot: DtoInterface,
    public readonly userId: string,
  ) {
    super(entityId, occurredAt, snapshot, {
      id: entityId,
      userId,
      deletedAt: occurredAt,
    });
  }
}
