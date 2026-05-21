import { DtoInterface } from '../application/query/dto/dto.interface';
import { DomainEventInterface } from '~/common/domain/model/event/domain-event.interface';

/**
 * DomainAbstractRoot serves as a base class for all domain entities that are considered "roots" in the
 * context of Domain-Driven Design (DDD).
 *
 * In DDD, a root entity is the main entry point for a cluster of related entities and value objects.
 * It is responsible for maintaining the integrity of the entire aggregate and ensuring
 * that all operations on the aggregate are performed through it.
 */
export abstract class DomainAbstractRoot {
  /**
   * Returns a Data Transfer Object (DTO) representation of the entity.
   * This method should be implemented by concrete classes to provide a DTO that represents the current state of the entity.
   * The DTO is typically used for caching, snapshotting, and transferring data across different layers of the application.
   * If the entity does not have a corresponding DTO or if it cannot be represented as a DTO, this method can return null.
   *
   * returning null indicate that the enotty should not be cached
   *
   * in terms of DDD this method breaks the domain application separation, but it is a necessary evil to allow for efficient caching and snapshotting of entities in the CQRS query side.
   */
  abstract getDto(): DtoInterface | null;

  /**
   * Indicates whether the entity is marked as deleted.
   * This method should be implemented by concrete classes to determine if the entity is
   * considered deleted based on their specific logic (e.g., a "deleted" flag, a "deletedAt" timestamp, etc.).
   */
  abstract isDeleted(): boolean;

  private readonly domainEvents: DomainEventInterface[] = [];

  /**
   * Applies a domain event to the entity.
   * This method is used to record domain events that occur as a result of operations on the entity.
   * The events are stored in an internal array and can be retrieved later using the pullEvents method.
   *
   * @param event The domain event to be applied to the entity.
   */
  protected apply(event: DomainEventInterface): void {
    this.domainEvents.push(event);
  }

  public pullEvents(): DomainEventInterface[] {
    const events = [...this.domainEvents];
    this.domainEvents.length = 0;
    return events;
  }

  /**
   * Merges the state of another DomainAbstractRoot into the current instance.
   * This method is useful for updating the current entity with the state of another entity, typically after loading from a repository or applying events.
   *
   * @param model The DomainAbstractRoot instance whose state should be merged into the current instance.
   */
  public merge(model: DomainAbstractRoot): void {
    // save the current events
    const currentEvents = this.pullEvents();

    // copy all properties from the provided model
    Object.assign(this, model);

    // re-apply the saved events
    currentEvents.forEach((event) => this.apply(event));
  }
}
