import { Id } from '~/common/domain/model/value-object/id';

/**
 * Represents the currently authenticated principal making a request.
 *
 * Encapsulates identity and authorisation context for use across the application and domain layers.
 * Intentionally kept narrow — this will be extended to support non-user entities (e.g. service accounts).
 */
export class LoggedInUser {
  constructor(
    public id: Id,
    public roles: string[] = [],
  ) {}
}
