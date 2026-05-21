import { Inject } from '@nestjs/common';
import { CommandRunner } from 'nest-commander';
import { AsyncLocalStorage } from 'async_hooks';
import { LoggedInUser } from '~/common/domain/logged-in-user';
import { randomUUID } from 'crypto';
import { Id } from '~/common/domain/model/value-object/id';

/**
 * Abstract base class for all CLI command runners in the application.
 *
 * Extends `nest-commander`'s {@link CommandRunner} to provide two cross-cutting
 * concerns that every CLI command requires:
 *
 * ### 1. Async-local-storage context bootstrapping
 * HTTP requests have middleware that populates the ALS store with a `requestId`
 * and an authenticated `actor`. CLI commands run outside of any HTTP context, so
 * this base class synthesises an equivalent store on every invocation:
 * - A fresh `requestId` (random UUID) is generated for correlation / tracing.
 * - A synthetic `actor` with the `ADMIN` role is created so that downstream
 *   services and repositories — which rely on the actor for authorisation checks
 *   and audit fields — behave correctly without requiring a real authenticated
 *   session.
 *
 * All code executed within {@link execute} inherits this store automatically via
 * Node's async context propagation, meaning repositories, services, and event
 * handlers see the same context as they would during an HTTP request.
 *
 * ### 2. Standardised error handling
 * Unhandled errors thrown by {@link execute} are caught by {@link run}, formatted
 * via {@link handleError}, and result in a `process.exit(1)` so the shell receives
 * a non-zero exit code — important for CI pipelines and scripted deployments.
 *
 * ### Usage
 * Subclasses must implement {@link execute} with their command logic. The `run`
 * method is called automatically by `nest-commander` and should not be overridden.
 *
 * @example
 * ```ts
 * @Command({ name: 'create-user', description: 'Creates a new admin user' })
 * export class CreateUserCommand extends BaseCommandRunner {
 *   async execute(params: string[], options?: Record<string, unknown>): Promise<void> {
 *     // 'this.als.getStore()' is populated and ready to use here
 *     await this.userService.create({ email: params[0] });
 *   }
 * }
 * ```
 */
export abstract class BaseCommandRunner extends CommandRunner {
  /**
   * The application-wide `AsyncLocalStorage` instance.
   * Injected so that {@link run} can open a request-scoped ALS context before
   * delegating to {@link execute}, making the store available to all downstream
   * code without explicit parameter threading.
   */
  @Inject(AsyncLocalStorage)
  protected readonly als!: AsyncLocalStorage<{ requestId: string; actor: LoggedInUser | null }>;

  /**
   * The command's business logic. Implemented by each concrete subclass.
   *
   * By the time this method is called, the ALS store is already populated with a
   * synthetic `requestId` and `actor`, so any service or repository that reads
   * the store will find valid values.
   *
   * @param passedParams - Positional arguments passed to the CLI command.
   * @param options - Named options/flags parsed from the command line.
   */
  abstract execute(passedParams: string[], options?: Record<string, unknown>): Promise<void>;

  /**
   * Entry point called by `nest-commander` when the CLI command is invoked.
   *
   * Bootstraps the ALS context and then delegates to {@link execute}. This method
   * should **not** be overridden in subclasses — put command logic in {@link execute}.
   *
   * ### Context setup
   * - `requestId` — a new UUID generated for this invocation, used for log
   *   correlation and event tracing throughout the command's execution.
   * - `actor` — a synthetic {@link LoggedInUser} with the `ADMIN` role, giving
   *   the command the same authorisation level as an admin HTTP request.
   *
   * @param passedParams - Positional arguments forwarded to {@link execute}.
   * @param options - Named options/flags forwarded to {@link execute}.
   */
  async run(passedParams: string[], options?: Record<string, unknown>): Promise<void> {
    const store = {
      // A fresh UUID ties all log entries and domain events from this command
      // invocation together, enabling end-to-end tracing in observability tools.
      requestId: randomUUID(),
      // Synthesise an ADMIN actor so that services & repositories that check the
      // actor's roles or record an 'updatedBy' field behave as expected in a CLI
      // context where there is no real authenticated session.
      actor: new LoggedInUser(Id.create(), ['ADMIN']),
    };

    // Open the ALS scope for the duration of this command. Everything called
    // inside the callback — including async continuations — will see this store.
    await this.als.run(store, async () => {
      try {
        await this.execute(passedParams, options);
      } catch (error) {
        // Delegate to the shared error formatter, then exit with a non-zero code
        // so that calling scripts and CI jobs can detect the failure.
        this.handleError(error);
        process.exit(1);
      }
    });
  }

  /**
   * Formats and prints an error to `stderr` before the process exits.
   *
   * Override in a subclass to customise error formatting (e.g. to include a
   * stack trace or to integrate with an external error reporting service).
   *
   * @param error - The caught error value. May be an `Error` instance or any
   *   other thrown value.
   */
  protected handleError(error: unknown): void {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`❌ ${message}`);
  }
}
