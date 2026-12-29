import { z } from 'zod';
import { UserRoles } from '~/common/domain/enum/user-roles';

export const UpdateUserRequestSchema = z
  .object({
    email: z.string().email().optional(),
    password: z.string().optional(),
    roles: z.array(z.nativeEnum(UserRoles)).optional(),
    mediaId: z.uuid().nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Email, password, roles, or mediaId must be provided',
  });

export type UpdateUserRequest = z.infer<typeof UpdateUserRequestSchema>;
