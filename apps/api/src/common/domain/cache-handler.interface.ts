import { DtoInterface } from '../application/query/dto/dto.interface';

/**
 * Port (in the hexagonal-architecture sense) for the application's caching layer.
 *
 * Defines the contract that any cache implementation must satisfy — whether backed
 * by Redis, Memcached, an in-memory store, or a no-op stub for testing. The rest
 * of the application depends only on this interface, keeping infrastructure
 * details out of the domain and application layers.
 *
 * ### Key design decisions
 * - **Versioned keys** — every typed method accepts a `version` number so that
 *   cached entries are automatically invalidated when a DTO's schema changes.
 *   Incrementing the version produces a new cache key, making stale data
 *   unreachable without requiring an explicit cache flush.
 * - **Typed vs. raw** — the typed methods (`get`, `getMany`, `set`, `delete`)
 *   work with {@link DtoInterface} objects and handle serialisation internally.
 *   The raw methods (`getRaw`, `setRaw`) operate on plain strings for use cases
 *   that need direct cache access (e.g. rate-limiting tokens, OTP codes).
 * - **Optional transformer** — `get` and `getMany` accept an optional `transformer`
 *   callback so callers can re-hydrate plain cache objects into rich class
 *   instances without coupling the cache layer to specific constructors.
 */
export interface CacheHandlerInterface {
  /**
   * Removes a single entry from the cache.
   *
   * Should be called after a delete or hard-removal operation to prevent stale
   * data from being served. The combination of `className` + `version` + `id`
   * must uniquely identify the cache key used when the entry was stored.
   *
   * @param id - The unique identifier of the cached entity (e.g. a UUID).
   * @param className - The DTO class name used as a cache-key namespace.
   * @param version - The schema version of the DTO; must match the version used
   *   when the entry was originally written.
   */
  delete(id: string, className: string, version: number): void;

  /**
   * Retrieves a single cached entry and optionally transforms it.
   *
   * Returns `null` when no entry exists for the given key, allowing callers to
   * fall through to the database on a cache miss.
   *
   * @param id - The unique identifier of the cached entity.
   * @param className - The DTO class name used as a cache-key namespace.
   * @param version - The schema version of the DTO.
   * @param transformer - Optional factory that receives the raw deserialised
   *   object and returns a typed instance (e.g. `(data) => plainToInstance(UserDto, data)`).
   *   When omitted the raw object is cast directly to `T`.
   * @returns The cached value as `T`, or `null` on a cache miss.
   */
  get<T extends object>(
    id: string,
    className: string,
    version: number,
    transformer?: (data: object) => T,
  ): Promise<T | null>;

  /**
   * Retrieves multiple cached entries in a single batch operation.
   *
   * The returned array preserves the same order as the input `ids` array.
   * Individual entries that are not found in the cache are represented as `null`,
   * so callers can identify which IDs need to be fetched from the database.
   *
   * @param ids - Ordered list of entity identifiers to look up.
   * @param className - The DTO class name used as a cache-key namespace.
   * @param version - The schema version of the DTO.
   * @param transformer - Optional factory applied to each cache hit to produce
   *   a typed instance; same semantics as in {@link get}.
   * @returns An array of the same length as `ids` where each element is either
   *   the cached `T` value or `null` for a miss.
   */
  getMany<T extends DtoInterface>(
    ids: string[],
    className: string,
    version: number,
    transformer?: (data: object) => T,
  ): Promise<(T | null)[]>;

  /**
   * Writes a DTO to the cache.
   *
   * The implementation is responsible for deriving a stable cache key from the
   * DTO (typically `className + version + dto.getId()`). Existing entries for
   * the same key are overwritten, making this method safe to call on both
   * creates and updates.
   *
   * @param dto - The data-transfer object to cache. Must implement
   *   {@link DtoInterface} so the implementation can extract the ID, class name,
   *   and version needed to build the cache key.
   * @param ttl - Optional time-to-live in seconds. When omitted the
   *   implementation's default TTL applies.
   */
  set(dto: DtoInterface, ttl?: number): Promise<void>;

  /**
   * Reads a raw string value directly from the cache by its exact key.
   *
   * Intended for low-level cache access that does not involve DTOs — for example,
   * storing OTP codes, rate-limit counters, or distributed locks.
   *
   * @param key - The exact cache key to look up.
   * @returns The stored string value, or `null` if the key does not exist or has
   *   expired.
   */
  getRaw(key: string): Promise<string | null>;

  /**
   * Writes a raw string value to the cache with a mandatory TTL.
   *
   * Unlike {@link set}, the TTL is required here because raw entries are not
   * tied to a versioned DTO lifecycle and must always have an explicit expiry to
   * prevent unbounded cache growth.
   *
   * @param key - The cache key under which the value will be stored.
   * @param value - The raw string payload to cache.
   * @param ttl - Time-to-live in seconds. The entry will be automatically
   *   evicted after this duration.
   */
  setRaw(key: string, value: string, ttl: number): Promise<void>;
}
