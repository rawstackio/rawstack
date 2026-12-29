import { z } from 'zod';

export const ListUsersQueryParamsSchema = z.object({
  page: z.coerce.number().optional(),
  perPage: z.coerce.number().optional(),
  q: z.string().optional(),
  role: z.enum(['ADMIN', 'VERIFIED_USER']).optional(),
  orderBy: z.enum(['createdAt', 'updatedAt', 'email']).optional().default('updatedAt'),
  order: z.enum(['DESC', 'ASC']).optional().default('DESC'),
  hasAvatar: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
});

export type ListUsersQueryParamsDto = z.infer<typeof ListUsersQueryParamsSchema>;
