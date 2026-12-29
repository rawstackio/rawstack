import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { AvatarSetting } from './avatar-setting';
import { prepareAvatarUpload, registerAvatarUpload } from '@/actions/avatar';
import { updateUser } from '@/actions/user';

vi.mock('@/actions/avatar', () => ({
  prepareAvatarUpload: vi.fn(),
  registerAvatarUpload: vi.fn(),
}));
vi.mock('@/actions/user', () => ({ updateUser: vi.fn() }));
vi.mock('@/lib/context/auth-context', () => ({
  useAuth: () => ({ refreshUser: vi.fn().mockResolvedValue(undefined) }),
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

test('uploads and registers the image, then patches the user with its mediaId', async () => {
  vi.stubEnv('NEXT_PUBLIC_MEDIA_URL', 'https://media.example.test');
  const headers = { 'Content-Type': 'image/png', 'If-None-Match': '*' };
  const path = 'user/upload/avatar.png';
  const url = 'https://storage.example.test/upload';
  vi.mocked(prepareAvatarUpload).mockResolvedValue({
    id: 'upload-id',
    access: 'upload',
    path,
    url,
    headers,
    expiresIn: 300,
  });
  vi.mocked(registerAvatarUpload).mockResolvedValue('media-id');
  vi.mocked(updateUser).mockResolvedValue({
    ok: true,
    included: {
      media: {
        'media-id': {
          id: 'media-id',
          userId: 'user-id',
          title: 'Profile photo',
          type: 'image',
          createdAt: '',
          updatedAt: '',
          assets: [{ id: 'file', path, createdAt: '', fileSize: 5, mimeType: 'image/png', width: 1, height: 1 }],
        },
      },
    },
    item: { id: 'user-id', email: 'member@example.test', roles: [], createdAt: '', updatedAt: '', mediaId: 'media-id' },
  });
  const put = vi.fn().mockResolvedValue({ ok: true });
  vi.stubGlobal('fetch', put);

  render(<AvatarSetting userId="user-id" />);
  const file = new File(['image'], 'photo.png', { type: 'image/png' });
  fireEvent.change(screen.getByLabelText('Profile photo'), { target: { files: [file] } });

  await waitFor(() => expect(updateUser).toHaveBeenCalledWith('user-id', { mediaId: 'media-id' }));
  expect(await screen.findByRole('button', { name: 'Change photo' })).toBeInTheDocument();
  expect(registerAvatarUpload).toHaveBeenCalledWith({ path, mimeType: 'image/png', fileSize: file.size });
  expect(prepareAvatarUpload).toHaveBeenCalledWith('image/png', file.size);
  expect(put).toHaveBeenCalledWith(url, { method: 'PUT', headers, body: file });
});

test('clears the avatar by patching mediaId to null', async () => {
  vi.mocked(updateUser).mockResolvedValue({
    ok: true,
    included: { media: {} },
    item: { id: 'user-id', email: 'member@example.test', roles: [], createdAt: '', updatedAt: '', mediaId: null },
  });
  render(<AvatarSetting userId="user-id" mediaId="existing-photo" />);

  fireEvent.click(screen.getByRole('button', { name: 'Remove photo' }));
  await waitFor(() => expect(updateUser).toHaveBeenLastCalledWith('user-id', { mediaId: null }));
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Remove photo' })).toBeNull());
});
