import UserModel from '@/lib/model/user-model';
import Api from '@/lib/api/api';
import { type ChangeEvent, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { MediaMimeType } from '@rawstack/api-client';
import { toast } from 'sonner';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { useAuth } from '@/lib/context/auth-context';

const MIME_TYPES = Object.values(MediaMimeType).filter((type) => type.startsWith('image/'));
const MAX_SIZE = 10 * 1024 * 1024;

interface Props {
  userId: string;
  mediaId?: string | null;
  avatarUrl?: string;
  email?: string;
  /** Set when an admin views someone else's account: they can remove the photo but not upload one. */
  moderate?: boolean;
}

export function AvatarSetting({ userId, mediaId, avatarUrl, email, moderate = false }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [savedAvatarUrl, setSavedAvatarUrl] = useState<string | null>();
  // A local copy of the chosen file, shown straight away and kept after upload so the photo doesn't flicker
  // back to initials while the processed CDN image loads.
  const [previewUrl, setPreviewUrl] = useState<string>();
  const [busy, setBusy] = useState<'upload' | 'remove'>();
  const { refreshUser } = useAuth();
  const queryClient = useQueryClient();

  useEffect(
    () => () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    },
    [previewUrl],
  );

  async function afterChange() {
    await Promise.all([
      moderate ? undefined : refreshUser().catch(() => {}),
      queryClient.invalidateQueries({ queryKey: ['users'] }),
      queryClient.invalidateQueries({ queryKey: ['user'] }),
      queryClient.invalidateQueries({ queryKey: ['admin-media'] }),
    ]);
  }

  async function onSelect(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file || busy) return;

    const mimeType = MIME_TYPES.find((type) => type === file.type);
    if (!mimeType) {
      toast.error('Choose a JPEG, PNG, WebP, or GIF image.');
      return;
    }
    if (file.size < 1 || file.size > MAX_SIZE) {
      toast.error('Choose an image up to 10 MB.');
      return;
    }

    setBusy('upload');
    setPreviewUrl(URL.createObjectURL(file));
    try {
      const url = await uploadAvatar(userId, file, mimeType);
      setSavedAvatarUrl(url ?? null);
      toast.success('Profile photo updated');
      await afterChange();
    } catch {
      setPreviewUrl(undefined);
      toast.error('Could not upload your profile photo. Try again.');
    } finally {
      setBusy(undefined);
    }
  }

  async function removeAvatar() {
    if (busy) return;
    setBusy('remove');
    try {
      await updateAvatarMedia(userId, null);
      setSavedAvatarUrl(null);
      setPreviewUrl(undefined);
      toast.success('Profile photo removed');
      await afterChange();
    } catch {
      toast.error(
        moderate
          ? 'Could not remove this profile photo. Try again.'
          : 'Could not remove your profile photo. Try again.',
      );
    } finally {
      setBusy(undefined);
    }
  }

  const currentAvatarUrl = previewUrl ?? (savedAvatarUrl === undefined ? avatarUrl : savedAvatarUrl);
  const hasAvatar = Boolean(previewUrl) || (savedAvatarUrl !== null && Boolean(currentAvatarUrl || mediaId));
  const initials = email?.slice(0, 2).toUpperCase() || 'RS';

  return (
    <div className="flex max-w-2xl items-center gap-4">
      <div className="relative">
        <Avatar className="size-16">
          {currentAvatarUrl && <AvatarImage className="object-cover" src={currentAvatarUrl} alt="Profile photo" />}
          <AvatarFallback className="text-lg">{initials}</AvatarFallback>
        </Avatar>
        {busy && (
          <div className="absolute inset-0 grid place-items-center rounded-full bg-background/70">
            <Spinner className="size-5" aria-label="Updating profile photo" />
          </div>
        )}
      </div>
      <div className="grid min-w-0 flex-1 gap-1.5">
        <p className="text-sm font-medium leading-none">Profile photo</p>
        <p className="text-xs text-muted-foreground">
          {moderate
            ? hasAvatar
              ? 'Only this user can upload a new photo, but you can remove this one.'
              : 'This user has not added a profile photo.'
            : 'JPEG, PNG, WebP, or GIF up to 10 MB. Visible to anyone.'}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {!moderate && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={Boolean(busy)}
              onClick={() => inputRef.current?.click()}
            >
              {busy === 'upload' ? 'Uploading…' : hasAvatar ? 'Change photo' : 'Upload photo'}
            </Button>
          )}
          {hasAvatar && busy !== 'upload' && (
            <Button
              type="button"
              variant={moderate ? 'outline' : 'ghost'}
              size="sm"
              disabled={Boolean(busy)}
              onClick={removeAvatar}
            >
              {busy === 'remove' ? 'Removing…' : 'Remove photo'}
            </Button>
          )}
        </div>
        {!moderate && (
          <input
            ref={inputRef}
            type="file"
            className="sr-only"
            tabIndex={-1}
            aria-label="Profile photo"
            accept={MIME_TYPES.join(',')}
            onChange={onSelect}
            disabled={Boolean(busy)}
          />
        )}
      </div>
    </div>
  );
}

async function uploadAvatar(userId: string, file: File, mimeType: (typeof MIME_TYPES)[number]) {
  const { data } = await Api.media.createFileAccess({
    access: 'upload',
    path: `avatar.${mimeType.split('/')[1]}`,
    mimeType,
    fileSize: file.size,
  });
  const upload = data.item;

  const response = await fetch(upload.url, { method: 'PUT', headers: upload.headers, body: file });
  if (!response.ok) throw new Error('Upload failed');

  const { data: registered } = await Api.media.createMedia({
    title: 'Profile photo',
    path: upload.path,
    mimeType,
    fileSize: file.size,
  });
  return updateAvatarMedia(userId, registered.item.id);
}

async function updateAvatarMedia(userId: string, mediaId: string | null) {
  const { data } = await Api.user.updateUser(userId, { mediaId });
  return UserModel.createFromApiUser(data.item, data.included).avatarUrl;
}
