import React from 'react';
import { Image } from 'react-native';
import type { Media } from '@rawstack/api-client';
import ReactTestRenderer from 'react-test-renderer';
import { AxiosHeaders } from 'axios';
import { launchImageLibrary } from 'react-native-image-picker';
import AvatarSetting from '../../../src/components/Settings/AvatarSetting';
import SettingsRow from '../../../src/components/Settings/SettingsRow';
import Api from '../../../src/lib/api/Api';

jest.mock('react-native-config', () => ({ MEDIA_URL: 'https://media.example.test/' }));
jest.mock('react-native-image-picker', () => ({ launchImageLibrary: jest.fn() }));
jest.mock('../../../src/lib/context/AuthContext', () => ({
  useAuth: () => ({ refreshUser: jest.fn().mockResolvedValue(undefined) }),
}));
jest.mock('../../../src/components/Settings/SettingsRow', () => ({
  __esModule: true,
  default: ({ children }: { children?: React.ReactNode }) => children,
}));
jest.mock('../../../src/lib/api/Api', () => ({
  __esModule: true,
  default: {
    media: { createFileAccess: jest.fn(), createMedia: jest.fn() },
    user: { updateUser: jest.fn() },
  },
}));

test('uploads the selected photo bytes before saving the avatar', async () => {
  const path = 'user/upload/avatar.png';
  const url = 'https://storage.example.test/upload';
  const headers = { 'Content-Type': 'image/png', 'If-None-Match': '*' };
  const response = {
    status: 200,
    statusText: 'OK',
    headers: {},
    config: { headers: new AxiosHeaders() },
  };
  jest.mocked(launchImageLibrary).mockResolvedValue({
    assets: [{ type: 'image/png', base64: 'AQID' }],
  });
  jest.mocked(Api.media.createFileAccess).mockResolvedValue({
    ...response,
    data: { item: { id: 'upload-id', access: 'upload', path, url, headers, expiresIn: 300 } },
  });
  const asset = { id: 'file', path, createdAt: '', fileSize: 3, mimeType: 'image/png' as const, width: 1, height: 1 };
  const photo: Media = {
    id: 'photo-id',
    userId: 'user-id',
    title: 'Profile photo',
    type: 'image',
    assets: [asset],
    createdAt: '',
    updatedAt: '',
  };
  jest.mocked(Api.media.createMedia).mockResolvedValue({ ...response, data: { item: photo } });
  jest.mocked(Api.user.updateUser).mockResolvedValue({
    ...response,
    data: {
      item: {
        id: photo.userId,
        email: 'example@rawstack.test',
        roles: [],
        createdAt: '',
        updatedAt: '',
        mediaId: photo.id,
      },
      included: { media: { [photo.id]: photo } },
    },
  });
  const fetchUpload = jest.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: true } as Response);

  let renderer!: ReactTestRenderer.ReactTestRenderer;
  try {
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(<AvatarSetting userId="user-id" />);
    });
    await ReactTestRenderer.act(async () => {
      await renderer.root.findByType(SettingsRow).props.onPress();
    });

    expect(Api.media.createFileAccess).toHaveBeenCalledWith({
      access: 'upload',
      path: 'avatar.png',
      mimeType: 'image/png',
      fileSize: 3,
    });
    expect(fetchUpload).toHaveBeenCalledWith(url, {
      method: 'PUT',
      headers,
      body: new Uint8Array([1, 2, 3]),
    });
    expect(Api.media.createMedia).toHaveBeenCalledWith({
      title: 'Profile photo',
      path,
      mimeType: 'image/png',
      fileSize: 3,
    });
    expect(Api.user.updateUser).toHaveBeenCalledWith('user-id', { mediaId: 'photo-id' });
    expect(renderer.root.findByType(Image).props.source.uri).toBe(
      'https://media.example.test/user/upload/avatar.png?w=128&h=128&fit=cover&format=webp',
    );
    expect(fetchUpload.mock.invocationCallOrder[0]).toBeLessThan(
      jest.mocked(Api.media.createMedia).mock.invocationCallOrder[0],
    );
  } finally {
    fetchUpload.mockRestore();
    if (renderer) await ReactTestRenderer.act(() => renderer.unmount());
  }
});
