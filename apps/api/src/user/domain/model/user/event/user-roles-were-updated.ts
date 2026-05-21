import { UserRoles } from '~/common/domain/enum/user-roles';
import { DomainEvent } from '~/common/domain/model/event/domain-event';
import { DtoInterface } from '~/common/application/query/dto/dto.interface';

export class UserRolesWereUpdated extends DomainEvent {
  readonly eventName = 'user.user.rolesWereUpdated';

  constructor(entityId: string, occurredAt: Date, snapshot: DtoInterface, roles: UserRoles[] = []) {
    super(entityId, occurredAt, snapshot, {
      id: entityId,
      roles,
      updatedAt: occurredAt,
    });
  }
}
