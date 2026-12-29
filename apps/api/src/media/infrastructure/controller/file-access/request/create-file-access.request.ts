import { z } from 'zod';
import { ImageTransformSchema } from './image-transform.request';
import { MediaModel } from '~/media/domain/model/media/media.model';

export const CreateFileAccessRequestSchema = z.discriminatedUnion('access', [
  z.object({
    access: z.literal('upload'),
    path: z
      .string()
      .trim()
      .min(1)
      .max(MediaModel.MAX_FILENAME_LENGTH)
      .regex(/^[^/\\]+$/),
    mimeType: z.enum(MediaModel.MEDIA_MIME_TYPES),
    fileSize: z.number().int().positive().max(MediaModel.MAX_FILE_UPLOAD_SIZE_BYTES),
  }),
  z.object({
    access: z.literal('download'),
    path: z.string().regex(MediaModel.MEDIA_PATH_PATTERN),
    transform: ImageTransformSchema.optional(),
  }),
]);

export type CreateFileAccessRequest = z.infer<typeof CreateFileAccessRequestSchema>;
