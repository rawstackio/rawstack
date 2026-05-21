import { Inject, Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { Subject, takeUntil } from 'rxjs';
import { EventBus } from '@nestjs/cqrs';
import { DomainEventInterface } from '../../domain/model/event/domain-event.interface';

/**
 * Contract for any external system that wants to receive domain events.
 *
 * Implementations of this interface act as adaptor bridges between the internal
 * CQRS event bus and an external transport — for example a WebSocket gateway,
 * a Redis pub/sub channel, an SNS topic, or a webhook dispatcher.
 *
 * Each adaptor receives a sanitised clone of the event (sensitive fields already
 * redacted) so individual adaptors do not need to implement their own data-masking.
 */
export interface EventBusAdaptor {
  /**
   * Receives a domain event and forwards it to the adaptor's target transport.
   *
   * Implementations should be defensive — any errors thrown here are caught by
   * {@link ExternalEventBus} and logged, so a failing adaptor will not interrupt
   * other registered adaptors or the main event pipeline.
   *
   * @param event - A sanitised, shallow-cloned copy of the original domain event.
   */
  dispatch(event: DomainEventInterface): void;
}

/**
 * Bridges the internal NestJS CQRS {@link EventBus} to one or more external
 * {@link EventBusAdaptor} implementations.
 *
 * ### Responsibilities
 * 1. **Fan-out** — subscribes to every event published on the internal event bus
 *    and forwards each one to all registered adaptors.
 * 2. **Data sanitisation** — before dispatching, creates a shallow clone of the
 *    event and redacts known sensitive fields (currently `password`) so that
 *    secrets are never leaked to external systems or logs.
 * 3. **Error isolation** — errors thrown by individual adaptors are caught and
 *    logged without affecting other adaptors or the main event stream, ensuring a
 *    single broken adaptor cannot bring down the entire event pipeline.
 * 4. **Lifecycle management** — uses an RxJS `takeUntil` + destroy Subject to
 *    automatically unsubscribe from the event bus when the NestJS module is torn
 *    down, preventing memory leaks and ghost subscriptions during hot-reloads or
 *    graceful shutdowns.
 *
 * ### Registering adaptors
 * Adaptors are injected via the `'EventBusAdaptors'` multi-provider token. Any
 * module can add an adaptor by providing it with `{ provide: 'EventBusAdaptors', useClass: MyAdaptor, multi: true }`.
 */
@Injectable()
export class ExternalEventBus implements OnModuleDestroy {
  /**
   * Emits once when the module is destroyed, signalling the RxJS subscription
   * to unsubscribe and releasing all held resources.
   */
  private destroy$ = new Subject<void>();

  private readonly logger = new Logger(ExternalEventBus.name);

  /**
   * @param eventBus - The NestJS CQRS event bus to subscribe to. Typed with
   *   {@link DomainEventInterface} so only domain events flow through this bus.
   * @param adaptors - Zero or more {@link EventBusAdaptor} instances injected via
   *   the `'EventBusAdaptors'` multi-provider token.
   */
  constructor(
    private eventBus: EventBus<DomainEventInterface>,
    @Inject('EventBusAdaptors') private adaptors: EventBusAdaptor[],
  ) {
    this.eventBus.pipe(takeUntil(this.destroy$)).subscribe({
      next: (event) => {
        try {
          // Shallow-clone the event and its data payload so that any mutations
          // made during sanitisation do not affect the original event object
          // still in use by internal CQRS handlers.
          const clonedEvent = { ...event, data: { ...event.data } };

          // Redact sensitive fields from the cloned data before the event leaves
          // the process boundary. Add further field names here as the domain grows.
          Object.keys(clonedEvent.data).forEach((key) => {
            if (key === 'password') {
              clonedEvent.data[key] = '***';
            }
          });

          // Dispatch the sanitised event to every registered adaptor.
          // Each adaptor is wrapped in its own try/catch so that one failing
          // adaptor cannot prevent subsequent adaptors from receiving the event.
          this.adaptors.forEach((adaptor) => {
            try {
              adaptor.dispatch(clonedEvent);
            } catch (error) {
              this.logger.error(
                `Error dispatching event to adaptor: ${error instanceof Error ? error.message : String(error)}`,
                error instanceof Error ? error.stack : undefined,
              );
            }
          });
        } catch (error) {
          // Catch errors from the cloning / sanitisation step so a malformed
          // event does not kill the observable subscription.
          this.logger.error(
            `Error processing event in ExternalEventBus: ${error instanceof Error ? error.message : String(error)}`,
            error instanceof Error ? error.stack : undefined,
          );
        }
      },
      error: (error) => {
        // The observable itself has errored (e.g. an unhandled upstream throw).
        // Log it — the subscription is now terminated and no further events will
        // be received until the service restarts.
        this.logger.error(
          `Error in ExternalEventBus subscription: ${error instanceof Error ? error.message : String(error)}`,
          error instanceof Error ? error.stack : undefined,
        );
      },
    });
  }

  /**
   * NestJS lifecycle hook called during application shutdown.
   *
   * Completes the `destroy$` subject, which causes the `takeUntil` operator to
   * unsubscribe from the event bus, preventing further event processing and
   * releasing any associated memory.
   */
  onModuleDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
