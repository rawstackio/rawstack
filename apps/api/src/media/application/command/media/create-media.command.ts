import { MediaMimeType } from '~/media/domain/model/media/media.model';
import { CreateMediaRequest } from '~/media/infrastructure/controller/media/request/create-media.request';

export class CreateMediaCommand {
  constructor(
    public readonly id: string,
    public readonly title: string,
    public readonly path: string,
    public readonly fileSize: number,
    public readonly mimeType: MediaMimeType,
  ) {}

  static fromRequest(id: string, dto: CreateMediaRequest): CreateMediaCommand {
    return new CreateMediaCommand(id, dto.title, dto.path, dto.fileSize, dto.mimeType);
  }
}
