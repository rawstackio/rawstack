import type { DtoInterface } from '~/common/application/query/dto/dto.interface';
import { DtoValidator } from '~/common/application/query/dto/dto.validator';

export class UserDto implements DtoInterface {
  public static readonly version = 4;

  constructor(
    public id: string,
    public email: string,
    public roles: string[],
    public createdAt: Date,
    public updatedAt: Date,
    public unverifiedEmail?: string,
    public mediaId: string | null = null,
  ) {}

  getId(): string {
    return this.id;
  }

  getVersion(): number {
    return UserDto.version;
  }
}

const validator = new DtoValidator(UserDto.name);

export function objectToUserDto(obj: object): UserDto {
  const user = validator.record(obj);
  return new UserDto(
    validator.string(user.id),
    validator.string(user.email),
    validator.stringArray(user.roles),
    validator.date(user.createdAt),
    validator.date(user.updatedAt),
    validator.optionalString(user.unverifiedEmail),
    validator.nullableString(user.mediaId ?? null),
  );
}
