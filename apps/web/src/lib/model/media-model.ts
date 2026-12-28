import type { Media, MediaAsset, MediaDto } from '@rawstack/api-client';

/** Holds plain fields only (no getters), so a spread copy can be passed from server to client components. */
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
    const base = process.env.NEXT_PUBLIC_MEDIA_URL?.trim().replace(/\/+$/, '');
    const publicUrl = base && asset?.path ? `${base}/${asset.path}` : undefined;
    const previewUrl =
      publicUrl && asset?.mimeType.startsWith('image/')
        ? `${publicUrl}?w=128&h=128&fit=cover&format=webp`
        : undefined;
    return new MediaModel(media.id, media.userId, media.title, media.type, media.assets, publicUrl, previewUrl);
  }
}
