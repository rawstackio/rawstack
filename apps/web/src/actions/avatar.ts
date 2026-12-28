'use server';

import type { CreateMediaRequest } from '@rawstack/api-client';
import { createSessionApi } from '@/lib/api/session-api';

export async function prepareAvatarUpload(mimeType: CreateMediaRequest['mimeType'], fileSize: number) {
  const ctx = await createSessionApi({ writeSession: true });
  if (!ctx) throw new Error('Sign in to upload an avatar');

  const { data } = await ctx.api.media.createFileAccess({
    access: 'upload',
    path: `avatar.${mimeType.split('/')[1]}`,
    mimeType,
    fileSize,
  });

  return data.item;
}

export async function registerAvatarUpload(upload: Omit<CreateMediaRequest, 'title'>) {
  const ctx = await createSessionApi({ writeSession: true });
  if (!ctx) throw new Error('Sign in to register an avatar');

  const { data } = await ctx.api.media.createMedia({ ...upload, title: 'Profile photo' });
  return data.item.id;
}
