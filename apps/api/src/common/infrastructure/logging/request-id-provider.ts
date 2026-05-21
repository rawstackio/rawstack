import { AsyncLocalStorage } from 'async_hooks';
import { Injectable } from '@nestjs/common';

/**
 * Provides read access to the current request's correlation ID from anywhere
 * in the application without requiring it to be explicitly threaded through
 * every function call.
 *
 * The correlation ID (`requestId`) is written into an {@link AsyncLocalStorage}
 * store at the start of each HTTP request (typically by a middleware or
 * interceptor) and is then implicitly available to all code that runs within
 * that request's async context — including repositories, services, event
 * handlers, and command handlers.
 *
 * Injecting `RequestIdProvider` is the idiomatic way to read the ID because it
 * hides the ALS mechanics and returns a safe empty string when called outside
 * of a request context (e.g. during bootstrap, in CLI commands, or in tests
 * that have not set up the store), rather than crashing with `undefined`.
 *
 * @example
 * ```ts
 * constructor(private readonly requestIdProvider: RequestIdProvider) {}
 *
 * doSomething() {
 *   const requestId = this.requestIdProvider.getRequestId();
 *   this.logger.log(`[${requestId}] Processing...`);
 * }
 * ```
 */
@Injectable()
export class RequestIdProvider {
  /**
   * @param als - The application-wide `AsyncLocalStorage` instance whose store
   *   is expected to contain a `requestId` field. The same instance must be used
   *   by the middleware/interceptor that populates the store on each request.
   */
  constructor(protected readonly als: AsyncLocalStorage<{ requestId: string }>) {}

  /**
   * Returns the correlation ID associated with the currently executing
   * async context.
   *
   * If the method is called outside of an active ALS context (i.e. no store has
   * been initialised for the current async chain) it returns an empty string
   * rather than throwing, making it safe to call unconditionally in shared
   * infrastructure code such as loggers and event pre-publish hooks.
   *
   * @returns The `requestId` string from the current ALS store, or `''` when no
   *   store is active.
   */
  getRequestId(): string {
    const store = this.als.getStore();
    return store?.requestId ?? '';
  }
}
