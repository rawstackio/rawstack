import { z } from 'zod';

export const ImageTransformSchema = z.strictObject({
  width: z.number().int().min(1).max(4000).optional(),
  height: z.number().int().min(1).max(4000).optional(),
  fit: z.enum(['cover', 'contain', 'fill', 'inside', 'outside']).optional(),
  quality: z.number().int().min(1).max(100).optional(),
  format: z.enum(['jpeg', 'png', 'webp', 'avif']).optional(),
});

export type ImageTransform = z.infer<typeof ImageTransformSchema>;
