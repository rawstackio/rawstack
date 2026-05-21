import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@generated/prisma';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';

/**
 * NestJS wrapper around the Prisma ORM client.
 *
 * Responsibilities:
 * - Bootstraps a `pg` connection pool using the `DATABASE_URL` environment
 *   variable and wires it into Prisma via the `@prisma/adapter-pg` driver adapter,
 *   enabling Prisma's edge-compatible query engine over a native PostgreSQL pool.
 * - Handles optional SSL negotiation controlled by the `DB_SSL` environment
 *   variable so the same image can run against both local (non-SSL) and
 *   cloud (SSL-required) databases without code changes.
 * - Manages the Prisma client lifecycle by connecting on module initialisation
 *   and gracefully disconnecting on module teardown, preventing connection leaks
 *   during application shutdown or hot-reloads.
 *
 * ### Environment variables
 * | Variable       | Description                                                      |
 * |----------------|------------------------------------------------------------------|
 * | `DATABASE_URL` | Full PostgreSQL connection string (required).                    |
 * | `DB_SSL`       | Enables SSL when set to `"true"`, `"1"`, or `"require"`.        |
 *
 * @example Injection in a repository
 * ```ts
 * constructor(private readonly prisma: PrismaService) {}
 *
 * async findById(id: string) {
 *   return this.prisma.user.findUnique({ where: { id } });
 * }
 * ```
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    // Normalise the DB_SSL env var to a lower-case string for comparison,
    // defaulting to an empty string when the variable is not set.
    const dbSsl = (process.env.DB_SSL ?? '').toLowerCase();

    // Accept the three most common truthy representations so the setting is
    // easy to configure regardless of the deployment tooling being used.
    const useSsl = dbSsl === 'true' || dbSsl === '1' || dbSsl === 'require';

    // Create a pg connection pool. The pool is shared across all Prisma queries,
    // providing efficient connection reuse and built-in backpressure management.
    const pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      // When SSL is required, disable certificate chain validation so the service
      // can connect to managed databases (e.g. AWS RDS) that use self-signed or
      // private CA certificates without needing to bundle the CA cert.
      ssl: useSsl ? { rejectUnauthorized: false } : undefined,
    });

    // The driver adapter bridges the pg pool with Prisma's query engine,
    // replacing the default Rust-based binary engine with a pure JS implementation
    // that is compatible with edge runtimes and serverless environments.
    const adapter = new PrismaPg(pool);

    super({ adapter });
  }

  /**
   * Lifecycle hook called once NestJS has finished instantiating all providers.
   *
   * Opens the Prisma client's connection to the database. This is preferred over
   * lazy connection (which happens on the first query) because it surfaces
   * misconfigured credentials or unreachable database hosts at startup rather
   * than mid-request.
   */
  async onModuleInit() {
    await this.$connect();
  }

  /**
   * Lifecycle hook called when the NestJS application is shutting down.
   *
   * Gracefully closes all open database connections in the pg pool, ensuring
   * in-flight queries are allowed to complete and no connections are left dangling
   * after the process exits.
   */
  async onModuleDestroy() {
    await this.$disconnect();
  }
}
