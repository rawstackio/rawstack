import { z } from 'zod';

export const CreateTokenActionRequestRequestSchema = z.object({
  token: z.string(),
});

export type CreateActionRequestRequest = z.infer<typeof CreateTokenActionRequestRequestSchema>;
