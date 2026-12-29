import { DtoValidator } from '~/common/application/query/dto/dto.validator';
import { MediaModel } from '~/media/domain/model/media/media.model';
import { type MediaAssetDto, MediaDto } from './media.dto';

const validator = new DtoValidator(MediaDto.name);

function objectToMediaAssetDto(obj: unknown): MediaAssetDto {
  const asset = validator.record(obj);
  return {
    id: validator.string(asset.id),
    path: validator.string(asset.path),
    createdAt: validator.date(asset.createdAt),
    fileSize: validator.finiteNumber(asset.fileSize),
    mimeType: validator.oneOf(asset.mimeType, MediaModel.MEDIA_MIME_TYPES),
    width: validator.nullableNumber(asset.width),
    height: validator.nullableNumber(asset.height),
  };
}

export function objectToMediaDto(obj: object): MediaDto {
  const media = validator.record(obj);
  return new MediaDto(
    validator.string(media.id),
    validator.string(media.userId),
    validator.string(media.title),
    validator.oneOf(media.type, MediaModel.MEDIA_TYPES),
    validator.array(media.assets).map(objectToMediaAssetDto),
    validator.date(media.createdAt),
    validator.date(media.updatedAt),
  );
}
