import { UnprocessableEntityException } from '~/common/domain/exception/unprocessable-entity.exception';
import { Id } from '~/common/domain/model/value-object/id';
import { MediaModel } from '~/media/domain/model/media/media.model';

describe('MediaModel.assertOwnedMediaPath', () => {
  const owner = Id.fromString('550E8400-E29B-41D4-A716-446655440000');
  const upload = Id.create();

  it('accepts UUIDs in either case and filenames up to 180 characters', () => {
    const path = `${owner}/${upload}/${'a'.repeat(176)}.png`;
    expect(() => MediaModel.assertOwnedMediaPath(path, owner)).not.toThrow();
  });

  it.each([
    `${Id.create()}/${upload}/photo.png`,
    `${owner}/invalid/photo.png`,
    `${owner}/${upload}/../photo.png`,
    `${owner}/${upload}/${'a'.repeat(177)}.png`,
  ])('rejects an unowned or malformed upload path %s', (path) => {
    expect(() => MediaModel.assertOwnedMediaPath(path, owner)).toThrow(UnprocessableEntityException);
  });
});
