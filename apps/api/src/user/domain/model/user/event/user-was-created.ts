import { UserRoles } from '~/common/domain/enum/user-roles';
import { DomainEvent } from '~/common/domain/model/event/domain-event';
import { DtoInterface } from '~/common/application/query/dto/dto.interface';

export class UserWasCreated extends DomainEvent {
  readonly eventName = 'user.user.wasCreated';

  constructor(entityId: string, occurredAt: Date, snapshot: DtoInterface, email: string, roles: UserRoles[] = []) {
    super(entityId, occurredAt, snapshot, {
      id: entityId,
      email,
      unverifiedEmail: email,
      roles,
      createdAt: occurredAt,
    });
  }
}
