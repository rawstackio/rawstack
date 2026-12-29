import { Inject, Injectable, Logger } from '@nestjs/common';
import { CacheHandlerInterface } from '../../../domain/cache-handler.interface';
import { UserRepositoryInterface } from '~/user/domain/model/user/user-repository.interface';
import { objectToUserDto, UserDto } from '~/common/application/query/user/dto/user.dto';
import DeserializationException from '~/common/application/exception/deserialization.exception';
import { UserRoles } from '~/common/domain/enum/user-roles';
import { Id } from '~/common/domain/model/value-object/id';

/**
 * Application-layer read service responsible for fetching {@link UserDto}
 * objects efficiently by combining a cache-first lookup with a database fallback.
 *
 * ### Cache strategy
 * All read methods follow the **cache-aside** (lazy-population) pattern:
 * 1. Attempt to satisfy the request from the cache.
 * 2. On a miss, load the aggregate from the repository, persist the resulting
 *    DTO back into the cache, and return it.
 *
 * This keeps the cache warm automatically without requiring a dedicated
 * population step, while ensuring the database is the authoritative source of
 * truth.
 *
 * ### Deserialization resilience
 * Cache hits that fail to deserialize into a valid {@link UserDto} (e.g. because
 * a schema migration left stale entries) are caught as {@link DeserializationException},
 * logged, and treated as cache misses so the request can still be served from
 * the database. All other errors are re-thrown to preserve normal error propagation.
 *
 * ### Responsibilities
 * - `getById` — single-user lookup with cache-aside.
 * - `getByIds` — batch lookup; only uncached IDs are fetched from the database,
 *   minimising round-trips.
 * - `list` — paginated, filterable user listing that delegates ID resolution to
 *   the repository and hydration to `getByIds`.
 */
@Injectable()
export class UserDtoProvider {
  private readonly logger = new Logger('UserDtoProvider');

  /**
   * @param repository - Domain repository used as the authoritative data source
   *   on cache misses.
   * @param cache - Cache handler used for read-through lookups and write-back
   *   population after database fetches.
   */
  constructor(
    @Inject('UserRepositoryInterface') private repository: UserRepositoryInterface,
    @Inject('CacheHandlerInterface') private cache: CacheHandlerInterface,
  ) {}

  /**
   * Fetches a single user by ID using a cache-aside strategy.
   *
   * Lookup order:
   * 1. Attempt to retrieve a deserialised {@link UserDto} from the cache.
   * 2. If the cache returns `null` (miss) or throws a {@link DeserializationException}
   *    (stale / incompatible entry), load the user aggregate from the repository,
   *    populate the cache with the fresh DTO, and return it.
   *
   * @param id - The UUID of the user to fetch.
   * @returns The {@link UserDto} for the requested user.
   * @throws {DeserializationException} is swallowed and logged; all other errors
   *   propagate to the caller.
   */
  async getById(id: string): Promise<UserDto> {
    let dto: UserDto | null = null;
    try {
      // Attempt cache lookup. objectToUserDto is passed as the transformer so
      // the raw cached object is re-hydrated into a typed UserDto instance.
      dto = await this.cache.get<UserDto>(id, UserDto.name, UserDto.version, objectToUserDto);
    } catch (e: unknown) {
      if (e instanceof DeserializationException) {
        // A DeserializationException means the cached data exists but is no
        // longer compatible with the current UserDto schema (e.g. after a
        // migration). Log it and fall through to the database so the request
        // can still be served, and the cache will be repopulated with fresh data.
        this.logger.error(e);
      } else {
        // Any other error (network failure, unexpected type, etc.) is not
        // something we can safely recover from here — re-throw it.
        throw e;
      }
    }

    if (!dto) {
      // Cache miss (or deserialization failure above): fetch from the database,
      // then write the DTO back into the cache for subsequent requests.
      const model = await this.repository.findById(new Id(id));
      dto = model.dto;

      await this.cache.set(dto);
    }

    return dto;
  }

  /**
   * Fetches multiple users by ID in a single batched operation.
   *
   * Uses a **partial cache-hit** strategy to minimise database round-trips:
   * 1. Attempt to retrieve all requested IDs from the cache in one batch call.
   * 2. Identify which IDs were not found (cache misses).
   * 3. Fetch only the missing users from the repository.
   * 4. Populate the cache with each newly fetched DTO.
   * 5. Splice the fresh DTOs back into the result array at their original positions,
   *    preserving the input order.
   *
   * @param ids - Ordered list of user UUIDs to fetch. An empty array returns
   *   immediately with no I/O.
   * @returns Active users in input order, omitting missing or deleted users.
   */
  async getByIds(ids: string[]): Promise<UserDto[]> {
    // Short-circuit to avoid a pointless cache/DB round-trip for empty input.
    if (!ids.length) {
      return [];
    }

    // Batch-fetch from cache. Positions without a hit will be null.
    const dtos = await this.cache.getMany<UserDto>(ids, UserDto.name, UserDto.version, objectToUserDto);

    // Identify which IDs were not present in the cache so we can fetch only
    // those from the database, rather than loading all users unconditionally.
    const uncachedIds = ids.filter((_id, index) => !dtos[index]);

    if (uncachedIds.length) {
      const uncachedUsers = await this.repository.findByIds(uncachedIds.map((item) => new Id(item)));

      for (const uncachedUser of uncachedUsers) {
        const dto = uncachedUser.dto;

        // Populate the cache so the next request for this user is served
        // without hitting the database.
        await this.cache.set(dto);

        // Splice the fresh DTO back into the correct position in the result
        // array so the returned order matches the input `ids` array.
        const dtoIndex = ids.indexOf(dto.id);
        dtos[dtoIndex] = dto;
      }
    }

    return dtos.filter((dto) => dto !== null);
  }

  /**
   * Returns a paginated, optionally filtered and sorted list of users.
   *
   * Delegates ID resolution (pagination, filtering, sorting) to the repository,
   * then hydrates the resulting ID list via {@link getByIds} to benefit from the
   * partial cache-hit strategy and avoid redundant database fetches.
   *
   * @param page - 1-based page number.
   * @param perPage - Maximum number of results to return per page.
   * @param q - Optional free-text search query (e.g. name or email substring).
   * @param role - Optional role filter; when provided only users with this role
   *   are included.
   * @param orderBy - Optional field name to sort results by.
   * @param orderDirection - Optional sort direction (`'asc'` or `'desc'`).
   * @returns An ordered array of {@link UserDto} objects for the requested page.
   */
  async list(
    page: number,
    perPage: number,
    q?: string,
    role?: UserRoles,
    orderBy?: string,
    orderDirection?: string,
    hasAvatar?: boolean,
  ): Promise<UserDto[]> {
    // Fetch only the IDs from the repository (cheap query), then hydrate via
    // getByIds which handles cache-aside for the actual DTO data.
    const ids = await this.repository.listIds(page, perPage, q, role, orderBy, orderDirection, hasAvatar);
    return await this.getByIds(ids);
  }
}
