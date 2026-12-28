import { useMutation, useQueryClient } from '@tanstack/react-query';
import Api from '@/lib/api/api';

/** Clears a user's profile photo. The image stays in the media library under Uploads. */
export function useRemoveUserAvatar(onRemoved: () => void) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (userId: string) => Api.user.updateUser(userId, { mediaId: null }),
    onSuccess: () => {
      onRemoved();
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-media'] }),
        queryClient.invalidateQueries({ queryKey: ['users'] }),
        queryClient.invalidateQueries({ queryKey: ['user'] }),
      ]);
    },
  });
}
