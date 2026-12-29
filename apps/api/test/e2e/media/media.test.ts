import { randomUUID } from 'node:crypto';
import { UserRoles } from '~/common/domain/enum/user-roles';
import { INestApplication, VersioningType } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from '~/app.module';
import { PrismaService } from '~/common/infrastructure/persistence/prisma/prisma.service';
import { ConfigService } from '@nestjs/config';
import { MEDIA_CACHE_CONTROL, MediaStorage } from '~/media/infrastructure/persistence/aws-s3/media-storage';
import UserProvider from '../../fixtures/user.provider';

describe('media', () => {
  const emails = ['media-owner@rawstack.io', 'media-other@rawstack.io', 'media-admin@rawstack.io'];
  const usersEndpoint = '/v1/user/users';
  const uploads = '/v1/media/file-access';
  const media = '/v1/media/media';
  const publicStorage = new MediaStorage(new ConfigService({ MEDIA_PUBLIC_URL: 'https://media.example.test' }));
  const storage = {
    requireBucket: jest.fn().mockReturnValue('test-media'),
    imageTransformUrl: publicStorage.imageTransformUrl.bind(publicStorage),
    signUpload: jest.fn().mockResolvedValue('https://media.example.test/upload'),
    signDownload: jest.fn().mockResolvedValue('https://media.example.test/download'),
    inspectUpload: jest.fn().mockResolvedValue({ width: 64, height: 48 }),
  };
  let app: INestApplication;
  let userIds: string[];
  let owner: string;
  let other: string;
  let admin: string;

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MediaStorage)
      .useValue(storage)
      .compile();

    app = module.createNestApplication();
    app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
    await app.init();

    const users = await Promise.all(
      emails.map((email, index) =>
        UserProvider.createUser(app, email, UserProvider.defaultPassword, index === 2 ? [UserRoles.Admin] : []),
      ),
    );
    userIds = users.map((user) => user.id.toString());
    [owner, other, admin] = await Promise.all(
      emails.map(async (email) => {
        const { body } = await request(app.getHttpServer())
          .post('/v1/auth/tokens')
          .send({ email, password: UserProvider.defaultPassword })
          .expect(201);
        return body.item.accessToken;
      }),
    );
  });

  afterAll(async () => {
    publicStorage.onModuleDestroy();
    if (!app) return;
    if (userIds) {
      await app.get(PrismaService).media.deleteMany({ where: { userId: { in: userIds } } });
      await UserProvider.deleteUsers(app, emails);
    }
    await app.close();
  });

  test('keeps Core available and rejects authenticated media requests without storage', async () => {
    const http = request(app.getHttpServer());
    const unconfigured = new MediaStorage(new ConfigService({ MEDIA_BUCKET_NAME: '' }));
    storage.requireBucket.mockImplementation(() => unconfigured.requireBucket());
    try {
      await http.get('/v1/user/users/current').auth(owner, { type: 'bearer' }).expect(200);
      await http.get(media).expect(401);
      const itemUrl = `${media}/${randomUUID()}`;
      for (const operation of [
        http.post(uploads),
        http.post(media),
        http.get(media),
        http.get(itemUrl),
        http.patch(itemUrl),
        http.delete(itemUrl),
      ]) {
        await operation.auth(owner, { type: 'bearer' }).expect(503);
      }
    } finally {
      storage.requireBucket.mockReturnValue('test-media');
      unconfigured.onModuleDestroy();
    }
  });

  test('registers media and scopes reads, updates, downloads and deletion to its owner', async () => {
    const http = request(app.getHttpServer());

    await http.get(media).expect(401);
    await http
      .post(uploads)
      .auth(owner, { type: 'bearer' })
      .send({
        access: 'upload',
        path: 'photo.png',
        mimeType: 'image/png',
      })
      .expect(400);

    const { body: upload } = await http
      .post(uploads)
      .auth(owner, { type: 'bearer' })
      .send({
        access: 'upload',
        path: 'my photo.png',
        mimeType: 'image/png',
        fileSize: 512,
      })
      .expect(201);
    const { path } = upload.item;
    expect(path).toMatch(new RegExp(`^${userIds[0]}/[^/]+/my-photo\\.png$`));
    expect(upload.item.url).toBe('https://media.example.test/upload');
    expect(upload.item).not.toHaveProperty('publicUrl');
    expect(upload.item.headers).toEqual({
      'Content-Type': 'image/png',
      'If-None-Match': '*',
      'Cache-Control': MEDIA_CACHE_CONTROL,
    });

    const registration = { title: 'Photo', path, mimeType: 'image/png', fileSize: 512 };
    await http.post(media).auth(other, { type: 'bearer' }).send(registration).expect(422);
    expect(storage.inspectUpload).not.toHaveBeenCalled();

    const { body: created } = await http.post(media).auth(owner, { type: 'bearer' }).send(registration).expect(201);
    const { id } = created.item;
    expect(storage.inspectUpload).toHaveBeenCalledWith(path, 'image/png', 512);
    expect(created.item).toMatchObject({
      userId: userIds[0],
      type: 'image',
      assets: [{ path, width: 64, height: 48 }],
    });
    expect(created.item.assets[0]).not.toHaveProperty('publicUrl');
    expect(created.item.assets[0]).not.toHaveProperty('previewUrl');
    await http.post(media).auth(owner, { type: 'bearer' }).send(registration).expect(409);

    const { body: ownerList } = await http.get(media).auth(owner, { type: 'bearer' }).expect(200);
    expect(ownerList.items).toEqual([created.item]);
    expect(ownerList.items[0]).not.toHaveProperty('ownerEmail');
    const { body: otherList } = await http.get(media).auth(other, { type: 'bearer' }).expect(200);
    expect(otherList.items).toEqual([]);
    expect(otherList.meta.pagination.totalItems).toBe(0);

    const itemUrl = `${media}/${id}`;
    const { body: fetched } = await http.get(itemUrl).auth(owner, { type: 'bearer' }).expect(200);
    expect(fetched.item).toEqual(created.item);
    const download = { access: 'download', path };
    await http.get(itemUrl).auth(other, { type: 'bearer' }).expect(404);
    await http.patch(itemUrl).auth(other, { type: 'bearer' }).send({ title: 'Other' }).expect(404);
    await http.delete(itemUrl).auth(other, { type: 'bearer' }).expect(404);
    await http.post(uploads).auth(other, { type: 'bearer' }).send(download).expect(404);
    expect(storage.signDownload).not.toHaveBeenCalled();

    const { body: updated } = await http
      .patch(itemUrl)
      .auth(owner, { type: 'bearer' })
      .send({ title: 'New title' })
      .expect(200);
    expect(updated.item.title).toBe('New title');
    expect(updated.item.assets).toEqual(created.item.assets);
    const { body: original } = await http.post(uploads).auth(owner, { type: 'bearer' }).send(download).expect(201);
    expect(original.item.url).toBe('https://media.example.test/download');
    expect(original.item).not.toHaveProperty('publicUrl');
    expect(storage.signDownload).toHaveBeenCalledWith(path);

    const resize = { ...download, transform: { width: 32, format: 'webp' } };
    await http.post(uploads).auth(other, { type: 'bearer' }).send(resize).expect(404);
    const { body: resized } = await http.post(uploads).auth(owner, { type: 'bearer' }).send(resize).expect(201);
    const variant = `https://media.example.test/${path}?w=32&format=webp`;
    expect(resized.item).toMatchObject({ url: variant, expiresIn: null });
    expect(resized.item).not.toHaveProperty('publicUrl');
    const { body: fullSize } = await http
      .post(uploads)
      .auth(owner, { type: 'bearer' })
      .send({ ...download, transform: {} })
      .expect(201);
    expect(fullSize.item).toMatchObject({ url: `https://media.example.test/${path}`, expiresIn: null });
    await http
      .post(uploads)
      .auth(owner, { type: 'bearer' })
      .send({
        ...download,
        transform: { width: 4001 },
      })
      .expect(400);

    await http.delete(itemUrl).auth(owner, { type: 'bearer' }).expect(204);
    const deleted = await app.get(PrismaService).media.findUnique({
      where: { id },
      include: { assets: true },
    });
    expect(deleted).toMatchObject({
      deletedAt: expect.any(Date),
      assets: [expect.objectContaining({ path })],
    });
    await http.get(itemUrl).auth(owner, { type: 'bearer' }).expect(404);
    await http.post(uploads).auth(owner, { type: 'bearer' }).send(download).expect(404);
  });

  test('sets, clears, and reads an owned avatar through the user resource', async () => {
    const http = request(app.getHttpServer());
    const userUrl = `/v1/user/users/${userIds[0]}`;
    const currentUser = '/v1/user/users/current';
    const { body: upload } = await http
      .post(uploads)
      .auth(owner, { type: 'bearer' })
      .send({ access: 'upload', path: 'avatar.png', mimeType: 'image/png', fileSize: 512 })
      .expect(201);
    const { body: photo } = await http
      .post(media)
      .auth(owner, { type: 'bearer' })
      .send({ title: 'Profile photo', path: upload.item.path, mimeType: 'image/png', fileSize: 512 })
      .expect(201);
    const payload = { mediaId: photo.item.id };

    await http.put(`${currentUser}/avatar`).auth(owner, { type: 'bearer' }).send(payload).expect(404);
    await http.patch(userUrl).send(payload).expect(401);
    await http.patch(userUrl).auth(other, { type: 'bearer' }).send(payload).expect(403);
    await http.patch(`/v1/user/users/${userIds[1]}`).auth(other, { type: 'bearer' }).send(payload).expect(422);
    await http.patch(userUrl).auth(owner, { type: 'bearer' }).send({ mediaId: randomUUID() }).expect(422);
    await http.patch(userUrl).auth(owner, { type: 'bearer' }).send({ mediaId: 'invalid' }).expect(400);

    const { body: saved } = await http.patch(userUrl).auth(owner, { type: 'bearer' }).send(payload).expect(200);

    const { body: current } = await http.get(currentUser).auth(owner, { type: 'bearer' }).expect(200);

    const { body: unchanged } = await http
      .patch(userUrl)
      .auth(owner, { type: 'bearer' })
      .send({ password: UserProvider.defaultPassword })
      .expect(200);

    for (const response of [saved, current, unchanged]) {
      expect(response.item.mediaId).toBe(photo.item.id);
      expect(response.item).not.toHaveProperty('avatarUrl');
      expect(response.included).toEqual({ media: { [photo.item.id]: photo.item } });
    }

    const { body: cleared } = await http
      .patch(userUrl)
      .auth(owner, { type: 'bearer' })
      .send({ mediaId: null })
      .expect(200);
    expect(cleared.item.mediaId).toBeNull();
    expect(cleared.item).not.toHaveProperty('avatarUrl');
    expect(cleared.included).toEqual({ media: {} });
    await http.get(`${media}/${photo.item.id}`).auth(owner, { type: 'bearer' }).expect(200);

    await http.patch(userUrl).auth(owner, { type: 'bearer' }).send(payload).expect(200);
    await http
      .delete(`${media}/${photo.item.id}`)
      .query({ assetId: photo.item.assets[0].id })
      .auth(admin, { type: 'bearer' })
      .expect(204);
    const { body: afterDelete } = await http.get(currentUser).auth(owner, { type: 'bearer' }).expect(200);
    expect(afterDelete.item.mediaId).toBeNull();
    expect(afterDelete.item).not.toHaveProperty('avatarUrl');
    expect(afterDelete.included).toEqual({ media: {} });
  });

  test('only administrators can browse registered uploads and profile photos across accounts', async () => {
    const http = request(app.getHttpServer());
    await http.get(media).query({ scope: 'all' }).expect(401);
    await http.get(media).query({ scope: 'all' }).auth(owner, { type: 'bearer' }).expect(403);
    await http.get(usersEndpoint).query({ hasAvatar: true }).auth(other, { type: 'bearer' }).expect(403);
    await http.get(media).query({ scope: 'unknown' }).auth(admin, { type: 'bearer' }).expect(400);

    const registered = [];
    for (const [token, title] of [
      [owner, 'Owner image'],
      [other, 'Other image'],
    ]) {
      const { body: upload } = await http
        .post(uploads)
        .auth(token, { type: 'bearer' })
        .send({ access: 'upload', path: 'library.png', fileSize: 512, mimeType: 'image/png' })
        .expect(201);
      const { body: created } = await http
        .post(media)
        .auth(token, { type: 'bearer' })
        .send({ title, path: upload.item.path, mimeType: 'image/png', fileSize: 512 })
        .expect(201);
      registered.push(created.item);
    }

    const { body: firstPage } = await http
      .get(media)
      .query({ scope: 'all', perPage: 1 })
      .auth(admin, { type: 'bearer' })
      .expect(200);
    const { body: secondPage } = await http
      .get(media)
      .query({ scope: 'all', page: 2, perPage: 1 })
      .auth(admin, { type: 'bearer' })
      .expect(200);
    expect(firstPage.meta.pagination).toEqual({ page: 1, perPage: 1, totalItems: 2 });
    expect([...firstPage.items, ...secondPage.items]).toEqual(
      expect.arrayContaining(
        registered.map((item, index) =>
          expect.objectContaining({
            title: item.title,
            userId: userIds[index],
            ownerEmail: emails[index],
            assets: item.assets,
          }),
        ),
      ),
    );

    for (const [index, token] of [owner, other].entries()) {
      await http
        .patch(`${usersEndpoint}/${userIds[index]}`)
        .auth(token, { type: 'bearer' })
        .send({ mediaId: registered[index].id })
        .expect(200);
    }
    const { body: users } = await http
      .get(usersEndpoint)
      .query({ hasAvatar: true })
      .auth(admin, { type: 'bearer' })
      .expect(200);
    expect(users.included.media).toEqual(Object.fromEntries(registered.map((item) => [item.id, item])));
    for (const user of users.items) {
      expect(user).not.toHaveProperty('avatarUrl');
      expect(users.included.media[user.mediaId].userId).toBe(user.id);
    }

    const { body: page } = await http
      .get(usersEndpoint)
      .query({ hasAvatar: true, perPage: 1 })
      .auth(admin, { type: 'bearer' })
      .expect(200);
    expect(Object.keys(page.included.media)).toEqual([page.items[0].mediaId]);

    await http.delete(`${media}/${registered[0].id}`).auth(owner, { type: 'bearer' }).expect(204);
    const { body: remaining } = await http
      .get(media)
      .query({ scope: 'all' })
      .auth(admin, { type: 'bearer' })
      .expect(200);
    expect(remaining.items.map((item: { title: string }) => item.title)).toEqual(['Other image']);

    const { body: avatars } = await http
      .get(usersEndpoint)
      .query({ hasAvatar: true })
      .auth(admin, { type: 'bearer' })
      .expect(200);
    expect(avatars.included.media).toEqual({ [registered[1].id]: registered[1] });
    expect(avatars.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: userIds[1],
          email: emails[1],
          mediaId: registered[1].id,
        }),
      ]),
    );
  });

  test('admin listings retain media with missing or deleted owners without exposing their emails', async () => {
    const prisma = app.get(PrismaService);
    const deletedId = randomUUID();
    const missingId = randomUUID();
    const uploads = [userIds[0], deletedId, missingId].map((userId) => ({
      id: randomUUID(),
      userId,
      title: 'Owner lookup',
      type: 'IMAGE' as const,
    }));
    await prisma.user.create({
      data: { id: deletedId, email: `${deletedId}@example.com`, hash: 'unused', deletedAt: new Date() },
    });
    try {
      await prisma.media.createMany({ data: uploads });
      const { body } = await request(app.getHttpServer())
        .get(media)
        .query({ scope: 'all' })
        .auth(admin, { type: 'bearer' })
        .expect(200);
      expect(body.items).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ id: uploads[0].id, ownerEmail: emails[0] }),
          expect.objectContaining({ id: uploads[1].id, ownerEmail: null }),
          expect.objectContaining({ id: uploads[2].id, ownerEmail: null }),
        ]),
      );
    } finally {
      await prisma.media.deleteMany({ where: { id: { in: uploads.map(({ id }) => id) } } });
      await prisma.user.delete({ where: { id: deletedId } });
    }
  });

  test('admins soft-delete only the selected upload and can repeat the request', async () => {
    const http = request(app.getHttpServer());
    const prisma = app.get(PrismaService);
    const mediaId = randomUUID();
    const primary = { id: randomUUID(), path: `${userIds[0]}/${randomUUID()}/cover.png` };
    const secondary = { id: randomUUID(), path: `${userIds[0]}/${randomUUID()}/extra.png` };
    await prisma.media.create({
      data: {
        id: mediaId,
        userId: userIds[0],
        title: 'Files to delete',
        type: 'IMAGE',
        assets: {
          create: [primary, secondary].map((asset) => ({ ...asset, fileSize: 512, mimeType: 'image/png' })),
        },
      },
    });

    const itemUrl = `${media}/${mediaId}`;
    const deletePrimary = () => http.delete(itemUrl).query({ assetId: primary.id });
    await deletePrimary().expect(401);
    await deletePrimary().auth(owner, { type: 'bearer' }).expect(403);
    await http
      .delete(`${media}/${randomUUID()}`)
      .query({ assetId: primary.id })
      .auth(admin, { type: 'bearer' })
      .expect(404);

    const { body: before } = await http.get(`${media}/${mediaId}`).auth(owner, { type: 'bearer' }).expect(200);
    expect(before.item.assets).toHaveLength(2);

    await deletePrimary().auth(admin, { type: 'bearer' }).expect(204);
    await deletePrimary().auth(admin, { type: 'bearer' }).expect(204);
    const retainedPrimary = await prisma.mediaAsset.findUnique({ where: { id: primary.id } });
    const retainedSecondary = await prisma.mediaAsset.findUnique({ where: { id: secondary.id } });
    expect(retainedPrimary).toMatchObject({ path: primary.path, deletedAt: expect.any(Date) });
    expect(retainedSecondary).toMatchObject({ path: secondary.path, deletedAt: null });

    const { body: after } = await http.get(`${media}/${mediaId}`).auth(owner, { type: 'bearer' }).expect(200);
    expect(after.item.assets.map((item: { id: string }) => item.id)).toEqual([secondary.id]);
    const { body: page } = await http.get(media).query({ scope: 'all' }).auth(admin, { type: 'bearer' }).expect(200);
    expect(
      page.items.flatMap((item: { assets: { id: string }[] }) => item.assets.map((asset) => asset.id)),
    ).not.toContain(primary.id);

    await http
      .post(uploads)
      .auth(owner, { type: 'bearer' })
      .send({ access: 'download', path: primary.path })
      .expect(404);
    await http.delete(itemUrl).query({ assetId: secondary.id }).auth(admin, { type: 'bearer' }).expect(204);
    expect(await prisma.media.findUnique({ where: { id: mediaId } })).toMatchObject({ deletedAt: expect.any(Date) });
    expect(await prisma.mediaAsset.findUnique({ where: { id: secondary.id } })).toMatchObject({
      path: secondary.path,
      deletedAt: expect.any(Date),
    });
    await http.get(`${media}/${mediaId}`).auth(owner, { type: 'bearer' }).expect(404);
  });
});
