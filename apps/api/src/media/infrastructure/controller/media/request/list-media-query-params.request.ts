import { z } from 'zod';

export const ListMediaQueryParamsSchema = z.object({
  page: z.coerce.number().int().min(1).max(1_000_000).optional(),
  perPage: z.coerce.number().int().min(1).max(100).optional(),
  scope: z.enum(['mine', 'all']).optional(),
});

export type ListMediaQueryParamsDto = z.infer<typeof ListMediaQueryParamsSchema>;
