import { useMutation, useQueryClient } from '@tanstack/react-query';
import Api from '@/lib/api/api';

export function useDeleteAdminMediaAsset(onDeleted: () => void) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ mediaId, assetId }: { mediaId: string; assetId: string }) => Api.media.deleteMedia(mediaId, assetId),
    onSuccess: () => {
      onDeleted();
      return queryClient.invalidateQueries({ queryKey: ['admin-media'] });
    },
  });
}
