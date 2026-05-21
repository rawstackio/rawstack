/**
 * DtoInterface defines the structure for Data Transfer Objects (DTOs) used in the application.
 *
 * They are the main drive of the CQRS query side, with query dealyin mostly with DTOs
 * They are really linked to caching and snapshotting, as they represent the state of an entity at a specific point in time.
 *
 * As they are cached eneitty they allow the api to perform lightning fast...
 * They also constitute the building blocks of complex responses...
 */
export interface DtoInterface {
  /**
   * getId returns the unique identifier of the DTO,
   * which is typically the same as the entity it represents. This is crucial for caching and snapshotting, as it allows the system to quickly retrieve and manage DTOs based on their IDs.
   */
  getId: () => string;
  /**
   * getVersion returns the version number of the DTO.
   * Theia allows for updates tot he structure if the dto to be imstantly remapped in the cache
   */
  getVersion: () => number;
}
