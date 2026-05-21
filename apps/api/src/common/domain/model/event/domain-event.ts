import { DomainEventInterface } from './domain-event.interface';
import { DtoInterface } from '../../../application/query/dto/dto.interface';

export abstract class DomainEvent implements DomainEventInterface {
  abstract readonly eventName: string;

  public requestId?: string;

  protected constructor(
    public readonly entityId: string,
    public readonly occurredAt: Date,
    public readonly snapshot: DtoInterface | null,
    public data: Record<string, any>,
  ) {}
}
