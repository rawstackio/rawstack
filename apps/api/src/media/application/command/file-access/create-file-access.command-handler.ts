import { Inject } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { EntityNotFoundException } from '~/common/domain/exception/entity-not-found.exception';
import { UnauthorizedException } from '~/common/domain/exception/unauthorized.exception';
import { UnprocessableEntityException } from '~/common/domain/exception/unprocessable-entity.exception';
import { Id } from '~/common/domain/model/value-object/id';
import { LoggedInUserProvider } from '~/common/infrastructure/security/provider/logged-in-user.provider';
import { FileAccessDto } from '~/media/application/query/file-access/dto/file-access.dto';
import { MediaModel } from '~/media/domain/model/media/media.model';
import { MediaRepositoryInterface } from '~/media/domain/model/media/media.repository-interface';
import {
  MEDIA_CACHE_CONTROL,
  MEDIA_URL_TTL_SECONDS,
  MediaStorage,
} from '~/media/infrastructure/persistence/aws-s3/media-storage';
import { CreateFileAccessCommand } from './create-file-access.command';

@CommandHandler(CreateFileAccessCommand)
export class CreateFileAccessCommandHandler implements ICommandHandler<CreateFileAccessCommand> {
  constructor(
    private readonly storage: MediaStorage,
    @Inject('MediaRepositoryInterface') private readonly repository: MediaRepositoryInterface,
    private readonly actorProvider: LoggedInUserProvider,
  ) {}

  async execute({ request }: CreateFileAccessCommand): Promise<FileAccessDto> {
    const user = this.actorProvider.getLoggedInUser();
    if (!user) throw new UnauthorizedException('Unauthorized');

    const id = Id.create().toString();

    if (request.access === 'download') {
      const mimeType = await this.repository.findAssetMimeType(request.path, user.id);
      if (!mimeType) throw new EntityNotFoundException('Media asset not found');
      if (request.transform && MediaModel.deriveMediaType(mimeType) !== 'image') {
        throw new UnprocessableEntityException('Image transforms require an image asset');
      }

      const url = request.transform
        ? this.storage.imageTransformUrl(request.path, request.transform)
        : await this.storage.signDownload(request.path);
      return {
        id,
        url,
        path: request.path,
        access: request.access,
        expiresIn: request.transform ? null : MEDIA_URL_TTL_SECONDS,
        headers: {},
      };
    }

    const name = MediaModel.sanitizeUploadName(request.path);
    MediaModel.validatePathMatchesMimeType(name, request.mimeType);
    const path = `${user.id}/${id}/${name}`;
    const url = await this.storage.signUpload(path, request.mimeType, request.fileSize);
    return {
      id,
      url,
      path,
      access: request.access,
      expiresIn: MEDIA_URL_TTL_SECONDS,
      headers: { 'Content-Type': request.mimeType, 'If-None-Match': '*', 'Cache-Control': MEDIA_CACHE_CONTROL },
    };
  }
}
