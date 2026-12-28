import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MediaDto } from '@rawstack/api-client';
import MediaModel from './media-model';

const photo: MediaDto = {
  id: 'photo',
  userId: 'owner',
  type: 'image',
  title: 'Photo',
  createdAt: '',
  updatedAt: '',
  assets: [
    { id: 'asset', path: 'photo.png', createdAt: '', fileSize: 10, mimeType: 'image/png', width: 1, height: 1 },
  ],
};

describe('MediaModel', () => {
  beforeEach(() => vi.stubEnv('NEXT_PUBLIC_MEDIA_URL', 'https://media.example.test/cdn/'));
  afterEach(() => vi.unstubAllEnvs());

  it('hydrates from API media with public and preview URLs', () => {
    expect(MediaModel.createFromApiMedia(photo)).toMatchObject({
      id: 'photo',
      userId: 'owner',
      title: 'Photo',
      type: 'image',
      assets: photo.assets,
      publicUrl: 'https://media.example.test/cdn/photo.png',
      previewUrl: 'https://media.example.test/cdn/photo.png?w=128&h=128&fit=cover&format=webp',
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

  it('has no URLs without an asset or a media base URL', () => {
    expect(MediaModel.createFromApiMedia({ ...photo, assets: [] }).publicUrl).toBeUndefined();
    vi.stubEnv('NEXT_PUBLIC_MEDIA_URL', '');
    expect(MediaModel.createFromApiMedia(photo).publicUrl).toBeUndefined();
  });
});
