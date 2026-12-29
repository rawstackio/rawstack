import { MediaAssetDto, MediaDto } from '~/common/application/query/media/dto/media.dto';
import { getAvatarAssets } from '~/user/application/avatar-assets';

describe('getAvatarAssets', () => {
  const date = new Date('2026-01-01');
  const image: MediaAssetDto = {
    id: 'a',
    path: 'photo.png',
    createdAt: date,
    fileSize: 512,
    mimeType: 'image/png',
    width: 8000,
    height: 5000,
  };

  it('rejects another user’s upload and non-image media', () => {
    const photo = new MediaDto('photo', 'owner', 'Photo', 'image', [image], date, date);
    const video = new MediaDto('video', 'owner', 'Video', 'video', [image], date, date);

    expect(getAvatarAssets(photo, 'other')).toEqual([]);
    expect(getAvatarAssets(video, 'owner')).toEqual([]);
  });

  it('keeps images up to 40 megapixels in creation and ID order without mutating the cached DTO', () => {
    const assets: MediaAssetDto[] = [
      { ...image, id: 'b' },
      { ...image, id: 'oversized', width: 8001 },
      { ...image, id: 'pdf', mimeType: 'application/pdf' },
      image,
      { ...image, id: 'first', createdAt: new Date('2025-12-31') },
    ];
    const media = new MediaDto('photo', 'owner', 'Photo', 'image', assets, date, date);

    expect(getAvatarAssets(media, 'owner').map(({ id }) => id)).toEqual(['first', 'a', 'b']);
    expect(media.assets.map(({ id }) => id)).toEqual(['b', 'oversized', 'pdf', 'a', 'first']);
  });
});
