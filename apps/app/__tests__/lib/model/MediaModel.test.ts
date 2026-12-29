import type { MediaDto, User } from '@rawstack/api-client';
import MediaModel from '../../../src/lib/model/MediaModel';
import UserModel from '../../../src/lib/model/UserModel';

jest.mock('react-native-config', () => ({ MEDIA_URL: 'https://media.example.test/cdn/' }));

const photo: MediaDto = {
  id: 'photo',
  userId: 'owner',
  type: 'image',
  title: 'Photo',
  createdAt: '',
  updatedAt: '',
  assets: [{ id: 'asset', path: 'photo.png', createdAt: '', fileSize: 10, mimeType: 'image/png', width: 1, height: 1 }],
};
const previewUrl = 'https://media.example.test/cdn/photo.png?w=128&h=128&fit=cover&format=webp';

describe('MediaModel', () => {
  it('hydrates from API media with public and preview URLs', () => {
    expect(MediaModel.createFromApiMedia(photo)).toMatchObject({
      id: 'photo',
      userId: 'owner',
      title: 'Photo',
      type: 'image',
      assets: photo.assets,
      publicUrl: 'https://media.example.test/cdn/photo.png',
      previewUrl,
    });
  });

  it('has no preview for files that are not images', () => {
    const media = MediaModel.createFromApiMedia({
      ...photo,
      type: 'document',
      assets: [{ ...photo.assets[0], path: 'report.pdf', mimeType: 'application/pdf' }],
    });
    expect(media.publicUrl).toBe('https://media.example.test/cdn/report.pdf');
    expect(media.previewUrl).toBeUndefined();
  });

  it('has no URLs without an asset', () => {
    const media = MediaModel.createFromApiMedia({ ...photo, assets: [] });
    expect(media.publicUrl).toBeUndefined();
    expect(media.previewUrl).toBeUndefined();
  });

  it('is the avatar of the user who owns it', () => {
    const user: User = { id: 'owner', email: 'a@example.com', roles: [], createdAt: '', updatedAt: '', mediaId: 'photo' };
    const included = { media: { photo } };
    expect(UserModel.createFromApiUser(user, included).avatar?.previewUrl).toBe(previewUrl);
    expect(UserModel.createFromApiUser({ ...user, id: 'other' }, included).avatar).toBeUndefined();
    expect(UserModel.createFromApiUser({ ...user, mediaId: null }, included).avatar).toBeUndefined();
  });
});
