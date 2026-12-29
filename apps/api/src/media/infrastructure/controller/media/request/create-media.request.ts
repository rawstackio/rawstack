import { z } from 'zod';
import { MediaModel } from '~/media/domain/model/media/media.model';

export const CreateMediaRequestSchema = z.object({
  id: z.uuid().optional(),
  title: z.string().trim().min(1).max(255),
  path: z.string().regex(MediaModel.MEDIA_PATH_PATTERN),
  fileSize: z.number().int().positive().max(MediaModel.MAX_FILE_UPLOAD_SIZE_BYTES),
  mimeType: z.enum(MediaModel.MEDIA_MIME_TYPES),
});

export type CreateMediaRequest = z.infer<typeof CreateMediaRequestSchema>;
