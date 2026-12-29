import { z } from 'zod';

export const UpdateMediaRequestSchema = z.object({
  title: z.string().trim().min(1).max(255),
});

export type UpdateMediaRequest = z.infer<typeof UpdateMediaRequestSchema>;
