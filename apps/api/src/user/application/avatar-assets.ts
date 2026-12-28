import type { MediaAssetDto, MediaDto } from '~/common/application/query/media/dto/media.dto';

export function getAvatarAssets(media: MediaDto, userId: string): MediaAssetDto[] {
  if (media.userId !== userId || media.type !== 'image') return [];

  return media.assets
    .filter(
      ({ mimeType, width, height }) => mimeType.startsWith('image/') && (width ?? 0) * (height ?? 0) <= 40_000_000,
    )
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id));
}
