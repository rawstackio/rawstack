import { afterEach, describe, it, expect, vi } from 'vitest';
import UserModel from './user-model';
import type { User, MediaDto } from '@rawstack/api-client';

describe('UserModel', () => {
  describe('constructor', () => {
    it('should create a UserModel instance with all properties', () => {
      const user = new UserModel('user-123', 'test@example.com', ['ADMIN', 'VERIFIED_USER'], 'pending@example.com');

      expect(user.id).toBe('user-123');
      expect(user.email).toBe('test@example.com');
      expect(user.roles).toEqual(['ADMIN', 'VERIFIED_USER']);
      expect(user.unverifiedEmail).toBe('pending@example.com');
    });

    it('should work without unverifiedEmail', () => {
      const user = new UserModel('user-123', 'test@example.com', [], undefined);

      expect(user.unverifiedEmail).toBeUndefined();
    });

    it('should work with empty roles', () => {
      const user = new UserModel('user-123', 'test@example.com', [], undefined);

      expect(user.roles).toEqual([]);
    });
  });

  describe('createFromApiUser', () => {
    afterEach(() => vi.unstubAllEnvs());

    it('builds a preview only for the owned avatar when a media base URL is configured', () => {
      vi.stubEnv('NEXT_PUBLIC_MEDIA_URL', 'https://media.example.test/cdn/');
      const user: User = {
        id: 'owner',
        email: 'user@example.com',
        roles: [],
        createdAt: '',
        updatedAt: '',
        mediaId: 'photo',
      };
      const photo: MediaDto = {
        id: 'photo',
        userId: user.id,
        type: 'image',
        title: 'Photo',
        createdAt: '',
        updatedAt: '',
        assets: [
          {
            id: 'asset',
            path: 'photo.png',
            createdAt: '',
            fileSize: 10,
            mimeType: 'image/png',
            width: 1,
            height: 1,
          },
        ],
      };
      const included = { media: { photo } };
      expect(UserModel.createFromApiUser(user, included).avatar?.previewUrl).toBe(
        'https://media.example.test/cdn/photo.png?w=128&h=128&fit=cover&format=webp',
      );
      expect(UserModel.createFromApiUser({ ...user, mediaId: null }, included).avatar?.previewUrl).toBeUndefined();
      expect(UserModel.createFromApiUser({ ...user, id: 'other' }, included).avatar?.previewUrl).toBeUndefined();
      expect(UserModel.createFromApiUser(user, { media: {} }).avatar?.previewUrl).toBeUndefined();
      vi.stubEnv('NEXT_PUBLIC_MEDIA_URL', '');
      expect(UserModel.createFromApiUser(user, included).avatar?.previewUrl).toBeUndefined();
    });

    it('should create a UserModel from API User object', () => {
      const apiUser = {
        id: 'user-456',
        email: 'api@example.com',
        roles: ['ADMIN', 'VERIFIED_USER'],
        unverifiedEmail: 'pending@example.com',
      } as User;

      const user = UserModel.createFromApiUser(apiUser);

      expect(user.id).toBe('user-456');
      expect(user.email).toBe('api@example.com');
      expect(user.roles).toEqual(['ADMIN', 'VERIFIED_USER']);
      expect(user.unverifiedEmail).toBe('pending@example.com');
    });

    it('should handle API User without unverifiedEmail', () => {
      const apiUser = {
        id: 'user-456',
        email: 'api@example.com',
        roles: ['VERIFIED_USER'],
      } as User;

      const user = UserModel.createFromApiUser(apiUser);

      expect(user.id).toBe('user-456');
      expect(user.email).toBe('api@example.com');
      expect(user.unverifiedEmail).toBeUndefined();
    });

    it('should handle empty roles array', () => {
      const apiUser = {
        id: 'user-789',
        email: 'test@example.com',
        roles: [],
      } as unknown as User;

      const user = UserModel.createFromApiUser(apiUser);

      expect(user.roles).toEqual([]);
    });
  });
});
