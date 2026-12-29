import { Inject } from '@nestjs/common';
import { EventBus } from '@nestjs/cqrs';
import { PrismaService } from './prisma.service';
import { DomainAbstractRoot } from '../../../domain/domain-abstract-root';
import { CacheHandlerInterface } from '../../../domain/cache-handler.interface';
import { RequestIdProvider } from '../../logging/request-id-provider';
import { DomainEventInterface } from '~/common/domain/model/event/domain-event.interface';

/**
 * Base class for all Prisma-backed repository implementations.
 *
 * Provides shared infrastructure concerns that every repository needs:
 * - Database access via {@link PrismaService}
 * - Domain event publishing via the CQRS {@link EventBus}
 * - Cache invalidation / population via {@link CacheHandlerInterface}
 * - Request-scoped correlation ID stamping via {@link RequestIdProvider}
 *
 * Concrete repositories should extend this class and call {@link saveAndPublish}
 * instead of interacting with Prisma, the event bus, or the cache directly.
 * This guarantees that persistence, event dispatch, and cache maintenance always
 * happen together as a single coordinated operation.
 */
export default class BaseRepositoryPrisma {
  /**
   * Prisma database client.
   * Used by subclasses to execute queries and mutations against the database.
   */
  @Inject(PrismaService)
  protected readonly prisma!: PrismaService;

  /**
   * CQRS event bus.
   * Used to publish domain events after an aggregate is successfully persisted,
   * ensuring that side-effects (e.g. emails, audit logs, projections) are only
   * triggered once the write has succeeded.
   */
  @Inject(EventBus)
  protected readonly eventBus!: EventBus;

  /**
   * Cache handler abstraction.
   * After a successful write the aggregate's DTO is either upserted into or
   * removed from the cache, keeping it consistent with the database.
   */
  @Inject('CacheHandlerInterface')
  protected cache!: CacheHandlerInterface;

  /**
   * Request ID provider.
   * Supplies the current request's correlation ID so that every domain event
   * dispatched within a request can be traced back to its originating HTTP call.
   */
  @Inject(RequestIdProvider)
  protected requestIdProvider!: RequestIdProvider;

  /**
   * Pre-publish hook executed for every domain event before it is dispatched.
   *
   * Stamps the event with the current request's correlation ID, enabling
   * end-to-end distributed tracing across event handlers and async workers.
   *
   * Override in a subclass if additional per-event enrichment is required.
   *
   * @param event - The domain event that is about to be published.
   */
  protected async eventPrePublishHook(event: DomainEventInterface): Promise<void> {
    event.requestId = this.requestIdProvider.getRequestId();
  }

  /**
   * Persists an aggregate, publishes its pending domain events, and synchronises
   * the cache — all in a single coordinated call.
   *
   * ### Execution order
   * 1. **Persist** — delegates to the caller-supplied `prismaUpsertHandler` so
   *    that the concrete repository controls exactly which Prisma operation runs
   *    (create, update, upsert, soft-delete, etc.).
   * 2. **Publish events** — drains the aggregate's internal event queue with
   *    {@link DomainAbstractRoot.pullEvents}, stamps each event with the current
   *    request ID via {@link eventPrePublishHook}, then publishes it on the event bus.
   *    Events are only dispatched after the write succeeds, preventing phantom
   *    side-effects on transactional failures.
   * 3. **Sync cache** — reads the aggregate's DTO and either:
   *    - deletes the cache entry when the aggregate is marked as deleted, or
   *    - upserts the cache entry for all other mutations.
   *    If the aggregate exposes no DTO, the cache step is skipped silently.
   *
   * @param model - The aggregate root instance to persist.
   * @param prismaUpsertHandler - A callback that receives the aggregate and
   *   executes the appropriate Prisma write, returning the (potentially
   *   updated) aggregate on success.
   * @returns The aggregate after persistence, with its event queue drained.
   *
   * @example
   * ```ts
   * async persist(user: UserAggregate): Promise<UserAggregate> {
   *   return this.saveAndPublish(user, async (u) => {
   *     await this.prisma.user.upsert({ ... });
   *     return u;
   *   });
   * }
   * ```
   */
  protected async saveAndPublish<T extends DomainAbstractRoot>(
    model: T,
    prismaUpsertHandler: (model: T) => Promise<T>,
  ): Promise<T> {
    // Step 1: persist the aggregate using the concrete repository's Prisma logic.
    await prismaUpsertHandler(model);

    await this.publishAndSyncCache(model);

    return model;
  }

  protected async publishAndSyncCache(model: DomainAbstractRoot): Promise<void> {
    // Step 2: drain and publish all domain events accumulated on the aggregate.
    const events = model.pullEvents();
    for (let i = 0; i < events.length; i++) {
      const event = events[i];
      // Stamp the event with the current request correlation ID before dispatch.
      await this.eventPrePublishHook(event);
      this.eventBus.publish(event);
    }

    // Step 3: keep the cache consistent with the newly persisted state.
    const dto = model.getDto();
    if (dto) {
      if (model.isDeleted()) {
        // Remove the entry so stale data is never served after a hard delete.
        void this.cache.delete(dto.getId(), dto.constructor.name, dto.getVersion());
      } else {
        // Upsert the latest DTO so subsequent reads can be served from cache.
        await this.cache.set(dto);
      }
    }
  }
}
