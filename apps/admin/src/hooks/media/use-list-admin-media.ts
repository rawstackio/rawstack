import { useQuery } from '@tanstack/react-query';
import Api from '@/lib/api/api';
import MediaModel from '@/lib/model/media-model';
import UserModel from '@/lib/model/user-model';

export type MediaSource = 'uploads' | 'avatars';

export type AdminMediaPage =
  | { source: 'uploads'; items: MediaModel[]; totalItems: number; totalPages: number }
  | { source: 'avatars'; items: UserModel[]; totalItems: number; totalPages: number };

export function useListAdminMedia(source: MediaSource, page: number) {
  return useQuery({
    queryKey: ['admin-media', source, page],
    queryFn: async ({ signal }) => {
      if (source === 'avatars') {
        const { data } = await Api.user.listUsers(page, 20, undefined, undefined, 'email', 'ASC', true, { signal });
        return { source, data } as const;
      }
      const { data } = await Api.media.listMedia(page, 20, 'all', { signal });
      return { source, data } as const;
    },
    select: (result): AdminMediaPage => {
      const { pagination } = result.data.meta;
      const totals = {
        totalItems: pagination.totalItems,
        totalPages: Math.max(1, Math.ceil(pagination.totalItems / pagination.perPage)),
      };

      if (result.source === 'avatars') {
        const { items, included } = result.data;
        return {
          source: 'avatars',
          items: items.map((item) => UserModel.createFromApiUser(item, included)),
          ...totals,
        };
      }
      return {
        source: 'uploads',
        items: result.data.items.map((item) => MediaModel.createFromApiMedia(item)),
        ...totals,
      };
    },
  });
}
