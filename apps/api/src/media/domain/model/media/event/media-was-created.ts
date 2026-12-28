import { DomainEvent } from '~/common/domain/model/event/domain-event';
import { DtoInterface } from '~/common/application/query/dto/dto.interface';

export class MediaWasCreated extends DomainEvent {
  public readonly eventName = 'media.media.wasCreated';

  constructor(
    entityId: string,
    occurredAt: Date,
    snapshot: DtoInterface,
    public readonly title: string,
    public readonly userId: string,
  ) {
    super(entityId, occurredAt, snapshot, {
      id: entityId,
      title,
      userId,
      createdAt: occurredAt,
    });
  }
}
