import type { Media, MediaAsset, MediaDto } from '@rawstack/api-client';
import { MEDIA_URL } from '../config/env';

export default class MediaModel {
  constructor(
    public readonly id: string,
    public readonly userId: string,
    public readonly title: string,
    public readonly type: Media['type'],
    public readonly assets: MediaAsset[],
    public readonly publicUrl?: string,
    public readonly previewUrl?: string,
  ) {}

  static createFromApiMedia(media: Media | MediaDto): MediaModel {
    const asset: MediaAsset | undefined = media.assets[0];
    const publicUrl = MEDIA_URL && asset?.path ? `${MEDIA_URL}/${asset.path}` : undefined;
    const previewUrl =
      publicUrl && asset?.mimeType.startsWith('image/') ? `${publicUrl}?w=128&h=128&fit=cover&format=webp` : undefined;
    return new MediaModel(media.id, media.userId, media.title, media.type, media.assets, publicUrl, previewUrl);
  }
}
