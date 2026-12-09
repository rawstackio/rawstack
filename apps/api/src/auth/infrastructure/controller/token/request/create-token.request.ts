import { z } from 'zod';

export const CreateTokenRequestSchema = z.object({
  email: z.string().email(),
  password: z.string().optional(),
  refreshToken: z.string().optional(),
  role: z.enum(['ADMIN']).optional(),
  invalidateTokens: z.boolean().optional(),
});

export type CreateTokenRequest = z.infer<typeof CreateTokenRequestSchema>;
