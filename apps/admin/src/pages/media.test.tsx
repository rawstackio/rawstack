import type { PropsWithChildren } from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, expect, test, vi } from 'vitest';
import { Media } from './media';

const { listMedia, listUsers, deleteMedia, updateUser } = vi.hoisted(() => ({
  listMedia: vi.fn(),
  listUsers: vi.fn(),
  deleteMedia: vi.fn(),
  updateUser: vi.fn(),
}));

vi.mock('@/lib/api/api', () => ({ default: { media: { listMedia, deleteMedia }, user: { listUsers, updateUser } } }));
vi.mock('@/components/layout/template', () => ({
  default: ({ children }: PropsWithChildren) => <>{children}</>,
}));

afterEach(() => vi.unstubAllEnvs());

test('browses uploaded files and switches to profile photos', async () => {
  vi.stubEnv('VITE_MEDIA_URL', 'https://media.example.test/');
  const publicUrl = 'https://media.example.test/cover.jpg';
  const item = {
    id: 'image-id',
    title: 'Cover',
    ownerEmail: 'member@example.test',
    userId: 'member-id',
    createdAt: '2026-12-11T09:00:00.000Z',
    type: 'image',
    assets: [{ id: 'asset-id', fileSize: 2048, path: 'cover.jpg', mimeType: 'image/jpeg', width: 1200, height: 800 }],
  };
  listMedia.mockImplementation(async (page) => ({
    data: {
      items: [{ ...item, title: page === 1 ? 'Cover' : 'Second page image' }],
      meta: { pagination: { page, perPage: 20, totalItems: 21 } },
    },
  }));
  listUsers.mockResolvedValue({
    data: {
      items: [{ id: 'member-id', email: item.ownerEmail, mediaId: item.id }],
      included: { media: { [item.id]: { id: item.id, userId: item.userId, assets: item.assets } } },
      meta: { pagination: { page: 1, perPage: 20, totalItems: 1 } },
    },
  });

  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <Media />
    </QueryClientProvider>,
  );

  expect((await screen.findAllByText('member@example.test')).length).toBeGreaterThan(0);
  expect(screen.getByText(/JPEG · 1200 × 800/)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Open Cover in a new tab' })).toHaveAttribute('href', publicUrl);
  expect(screen.getByRole('presentation')).toHaveAttribute(
    'src',
    'https://media.example.test/cover.jpg?w=128&h=128&fit=cover&format=webp',
  );
  expect(screen.getAllByText('2.0 KB').length).toBeGreaterThan(0);
  expect(listMedia).toHaveBeenCalledWith(1, 20, 'all', expect.any(Object));

  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(await screen.findByText('Second page image')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Profile photos' }));
  expect(await screen.findByRole('link', { name: 'Open Profile photo in a new tab' })).toHaveAttribute(
    'href',
    publicUrl,
  );
  expect(screen.getByRole('presentation')).toHaveAttribute(
    'src',
    'https://media.example.test/cover.jpg?w=128&h=128&fit=cover&format=webp',
  );
  expect(listUsers).toHaveBeenLastCalledWith(1, 20, undefined, undefined, 'email', 'ASC', true, expect.any(Object));
  expect(screen.getByRole('columnheader', { name: 'User' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Delete Profile photo' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Remove profile photo for member@example.test' })).toBeInTheDocument();
});

test('removes a profile photo only after confirmation', async () => {
  vi.stubEnv('VITE_MEDIA_URL', 'https://media.example.test');
  let hasAvatar = true;
  const asset = { id: 'avatar-asset', fileSize: 1024, path: 'avatar.png', mimeType: 'image/png' };
  listMedia.mockResolvedValue({ data: { items: [], meta: { pagination: { page: 1, perPage: 20, totalItems: 0 } } } });
  listUsers.mockImplementation(async () => ({
    data: {
      items: hasAvatar ? [{ id: 'member-id', email: 'member@example.test', mediaId: 'avatar-id' }] : [],
      included: { media: hasAvatar ? { 'avatar-id': { id: 'avatar-id', userId: 'member-id', assets: [asset] } } : {} },
      meta: { pagination: { page: 1, perPage: 20, totalItems: hasAvatar ? 1 : 0 } },
    },
  }));
  updateUser.mockReset().mockImplementation(async () => {
    hasAvatar = false;
  });

  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <Media />
    </QueryClientProvider>,
  );

  fireEvent.click(await screen.findByRole('button', { name: 'Profile photos' }));
  const trigger = await screen.findByRole('button', { name: 'Remove profile photo for member@example.test' });
  fireEvent.click(trigger);
  const confirmation = screen.getByRole('alertdialog', { name: 'Remove profile photo?' });
  fireEvent.click(within(confirmation).getByRole('button', { name: 'Cancel' }));
  expect(updateUser).not.toHaveBeenCalled();

  fireEvent.click(trigger);
  fireEvent.click(screen.getByRole('button', { name: 'Remove photo' }));
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  expect(updateUser).toHaveBeenCalledWith('member-id', { mediaId: null });
  expect(await screen.findByText('No profile photos yet.')).toBeInTheDocument();
});

test('deletes a file only after confirmation and refreshes the list', async () => {
  vi.stubEnv('VITE_MEDIA_URL', 'https://media.example.test');
  const item = {
    id: 'delete-media-id',
    title: 'Report',
    ownerEmail: 'member@example.test',
    createdAt: '2026-12-11T09:00:00.000Z',
    type: 'document',
    assets: [{ id: 'delete-asset-id', fileSize: 1024, path: 'report.pdf', mimeType: 'application/pdf' }],
  };
  let uploaded = true;
  listMedia.mockImplementation(async () => ({
    data: {
      items: uploaded ? [item] : [],
      meta: { pagination: { page: 1, perPage: 20, totalItems: uploaded ? 1 : 0 } },
    },
  }));
  deleteMedia
    .mockReset()
    .mockRejectedValueOnce(new Error('Could not save the deletion'))
    .mockImplementationOnce(async () => {
      uploaded = false;
    });

  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <Media />
    </QueryClientProvider>,
  );

  const trigger = await screen.findByRole('button', { name: 'Delete Report' });
  expect(screen.getByRole('link', { name: 'Open Report in a new tab' })).toHaveAttribute(
    'href',
    'https://media.example.test/report.pdf',
  );
  expect(screen.queryByRole('presentation')).toBeNull();
  fireEvent.click(trigger);
  const confirmation = screen.getByRole('alertdialog', { name: 'Delete file?' });
  expect(within(confirmation).getByText(/“Report”/)).toBeInTheDocument();
  fireEvent.click(within(confirmation).getByRole('button', { name: 'Cancel' }));
  expect(deleteMedia).not.toHaveBeenCalled();

  fireEvent.click(trigger);
  fireEvent.click(screen.getByRole('button', { name: 'Delete file' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('The file could not be deleted.');
  expect(deleteMedia).toHaveBeenCalledWith(item.id, item.assets[0].id);

  fireEvent.click(screen.getByRole('button', { name: 'Delete file' }));
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  expect(await screen.findByText('No uploads yet.')).toBeInTheDocument();
  expect(deleteMedia).toHaveBeenCalledTimes(2);
});
