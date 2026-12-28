import type { MediaAsset } from '@rawstack/api-client';

export function mediaUrls(asset?: Pick<MediaAsset, 'path' | 'mimeType'>) {
  const base = import.meta.env.VITE_MEDIA_URL?.trim().replace(/\/+$/, '');
  if (!base || !asset?.path) return { publicUrl: null, previewUrl: null };

  return {
    publicUrl: `${base}/${asset.path}`,
    previewUrl: asset.mimeType.startsWith('image/') ? `${base}/${asset.path}?w=128&h=128&fit=cover&format=webp` : null,
  };
}
