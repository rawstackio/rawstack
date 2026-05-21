import { Injectable, OnModuleInit } from '@nestjs/common';
import { CommandBus, ICommand } from '@nestjs/cqrs';
import { AsyncLocalStorage } from 'async_hooks';
import { LoggedInUser } from '~/common/domain/logged-in-user';

/**
 * A decorator around NestJS's {@link CommandBus} that ensures every command
 * execution carries a valid **async-local-storage (ALS) context** containing
 * a `requestId` and an optional `actor`.
 *
 * ### Problem being solved
 * NestJS CQRS dispatches commands from sagas and event handlers on continuations
 * that are outside the original HTTP request's async context. This means the ALS
 * store — which holds the correlation `requestId` and the authenticated `actor` —
 * is `undefined` by the time the command handler runs, breaking distributed
 * tracing and authorization checks.
 *
 * ### Solution
 * On module initialisation this service monkey-patches `CommandBus.execute` with
 * {@link executeWithContext}. That wrapper inspects the command for an embedded
 * `requestId` (set by sagas/event publishers) and, when found, creates a fresh
 * ALS scope so that every downstream call — repositories, services, logging — can
 * read the correct context via `AsyncLocalStorage.getStore()`.
 *
 * ### Context propagation rules
 * | Scenario | Behaviour |
 * |---|---|
 * | Command carries a `requestId` | A new ALS scope is created with that ID, preserving the `actor` from any existing scope. |
 * | Command has no `requestId` | The original `execute` is called as-is; any existing ALS scope remains active. |
 *
 * @see {@link AsyncLocalStorage} — Node.js built-in for implicit context propagation.
 * @see {@link CommandBus} — NestJS CQRS command dispatcher being wrapped.
 */
@Injectable()
export class AsyncContextCommandBus implements OnModuleInit {
  /**
   * Holds a reference to the original, unpatched `CommandBus.execute` method.
   * Stored so that {@link executeWithContext} can delegate to it after setting
   * up the ALS scope, avoiding infinite recursion.
   */
  private originalExecute: any;

  /**
   * @param commandBus - The NestJS CQRS command bus whose `execute` method will
   *   be patched to inject ALS context on every dispatch.
   * @param als - The application-wide `AsyncLocalStorage` instance that stores
   *   the `requestId` and `actor` for each concurrent request/operation.
   */
  constructor(
    private readonly commandBus: CommandBus,
    private readonly als: AsyncLocalStorage<{ requestId: string; actor: LoggedInUser | null }>,
  ) {}

  /**
   * Patches `CommandBus.execute` once all NestJS providers are ready.
   *
   * Called automatically by the NestJS lifecycle. Saves a bound reference to the
   * original method before replacing it with {@link executeWithContext}, ensuring
   * the patch is applied exactly once and that the original behaviour is always
   * reachable.
   */
  onModuleInit() {
    // Capture the original execute before overwriting it so we can delegate to
    // it after the ALS context has been established.
    this.originalExecute = this.commandBus.execute.bind(this.commandBus);
    this.commandBus.execute = this.executeWithContext.bind(this);
  }

  /**
   * Replacement for `CommandBus.execute` that wraps dispatch in an ALS scope
   * when the command carries a `requestId`.
   *
   * Commands originating from sagas or domain-event handlers are expected to
   * embed a `requestId` on the command object so the correlation ID established
   * during the original HTTP request is carried forward through the async chain.
   *
   * @param command - The CQRS command to dispatch. May optionally have a
   *   `requestId` property (not part of the `ICommand` interface, but set
   *   by convention on commands produced by sagas/event handlers).
   * @returns The result produced by the command handler.
   */
  private async executeWithContext<T extends ICommand = ICommand>(command: T): Promise<any> {
    // Read the requestId that sagas/event handlers embed on the command.
    // This is a duck-typed access because ICommand does not define requestId.
    const requestId = (command as any).requestId;

    if (requestId) {
      // Retrieve any existing store so we can forward the authenticated actor
      // into the new scope. This handles cases where a command is dispatched
      // from within an already-active ALS context (e.g. nested sagas).
      const currentStore = this.als.getStore();

      // Build the new store for this command's execution scope.
      const store = {
        requestId,
        // Carry the actor forward from the parent context when available so
        // that authorization checks inside the command handler still work.
        actor: currentStore?.actor ?? null,
      };

      // Run the original execute inside a fresh ALS scope. All async operations
      // spawned by the command handler (repositories, services, event handlers)
      // will inherit this store automatically via Node's async context tracking.
      return this.als.run(store, () => {
        return this.originalExecute(command);
      });
    }

    // No requestId on the command — dispatch normally. If an ALS scope is
    // already active (e.g. the call originates from an HTTP request handler)
    // it will continue to be visible to the command handler unchanged.
    return this.originalExecute(command);
  }
}
