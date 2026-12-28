import DeserializationException from '~/common/application/exception/deserialization.exception';
import { objectToUserDto, UserDto } from '~/common/application/query/user/dto/user.dto';

describe('objectToUserDto', () => {
  const createdAt = new Date('2026-01-02T03:04:05.000Z');
  const updatedAt = new Date('2026-02-03T04:05:06.000Z');
  const user = new UserDto('user', 'user@example.com', ['VERIFIED_USER'], createdAt, updatedAt);

  it('restores dates and optional fields from a Redis entry', () => {
    const dto = new UserDto(user.id, user.email, user.roles, createdAt, updatedAt, 'new@example.com', 'avatar');
    expect(objectToUserDto(JSON.parse(JSON.stringify(dto)))).toStrictEqual(dto);
  });

  it('accepts in-memory dates and the default optional values', () => {
    expect(objectToUserDto(user)).toStrictEqual(user);
  });

  it('defaults missing media IDs to null', () => {
    const { id, email, roles } = user;
    expect(objectToUserDto({ id, email, roles, createdAt, updatedAt })).toStrictEqual(user);
  });

  it.each([
    { roles: ['ADMIN', 1] },
    { createdAt: 'invalid' },
    { updatedAt: '2026-02-30T00:00:00Z' },
    { unverifiedEmail: null },
    { mediaId: 123 },
  ])('rejects invalid cached fields %j', (fields) => {
    expect(() => objectToUserDto({ ...user, ...fields })).toThrow(DeserializationException);
  });
});
