import * as dayjs from 'dayjs';
import { MediaType, Prisma } from '@generated/prisma';
import { Injectable } from '@nestjs/common';
import BaseRepositoryPrisma from '~/common/infrastructure/persistence/prisma/base-repository-prisma';
import { ConflictException } from '~/common/domain/exception/conflict.exception';
import { EntityNotFoundException } from '~/common/domain/exception/entity-not-found.exception';
import { Id } from '~/common/domain/model/value-object/id';
import { MediaRepositoryInterface } from '~/media/domain/model/media/media.repository-interface';
import { MediaMimeType, MediaModel, MediaType as DomainMediaType } from '~/media/domain/model/media/media.model';
import { MediaAssetModel } from '~/media/domain/model/media/media-asset.model';

const ACTIVE_ASSETS = { assets: { where: { deletedAt: null } } } as const;
type PrismaMediaWithAssets = Prisma.MediaGetPayload<{ include: typeof ACTIVE_ASSETS }>;

const MEDIA_TYPE_TO_PRISMA: Record<DomainMediaType, MediaType> = {
  image: MediaType.IMAGE,
  video: MediaType.VIDEO,
  document: MediaType.DOCUMENT,
  audio: MediaType.AUDIO,
};

const PRISMA_TO_MEDIA_TYPE: Record<MediaType, DomainMediaType> = {
  IMAGE: 'image',
  VIDEO: 'video',
  DOCUMENT: 'document',
  AUDIO: 'audio',
};

@Injectable()
export class MediaRepositoryPrisma extends BaseRepositoryPrisma implements MediaRepositoryInterface {
  async persist(media: MediaModel): Promise<MediaModel> {
    return this.saveAndPublish(media, async (model) => {
      try {
        const row = model.internalId
          ? await this.prisma.media.update({
              where: { internalId: model.internalId, deletedAt: null },
              data: {
                title: model.title,
                updatedAt: model.updatedAt.toDate(),
                deletedAt: model.deletedAt?.toDate(),
              },
              include: ACTIVE_ASSETS,
            })
          : await this.prisma.media.create({
              data: {
                id: model.id.toString(),
                title: model.title,
                type: MEDIA_TYPE_TO_PRISMA[model.type],
                userId: model.userId.toString(),
                createdAt: model.createdAt.toDate(),
                updatedAt: model.updatedAt.toDate(),
                assets: {
                  create: model.assets.map((asset) => ({
                    id: asset.id.toString(),
                    path: asset.path,
                    fileSize: asset.fileSize,
                    mimeType: asset.mimeType,
                    width: asset.dimensions?.width,
                    height: asset.dimensions?.height,
                    createdAt: asset.createdAt.toDate(),
                  })),
                },
              },
              include: ACTIVE_ASSETS,
            });

        model.merge(this.modelFromPrisma(row));

        return model;
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError) {
          if (error.code === 'P2002') throw new ConflictException('Media ID or asset path is already registered');
          if (error.code === 'P2025') throw new EntityNotFoundException('Media not found');
        }
        throw error;
      }
    });
  }

  async findById(id: Id, userId?: Id): Promise<MediaModel> {
    const media = await this.prisma.media.findUnique({
      where: { id: id.toString(), userId: userId?.toString(), deletedAt: null },
      include: ACTIVE_ASSETS,
    });
    if (!media) throw new EntityNotFoundException('Media not found');

    return this.modelFromPrisma(media);
  }

  async findByIds(ids: Id[]): Promise<MediaModel[]> {
    if (!ids.length) return [];

    const rows = await this.prisma.media.findMany({
      where: { id: { in: ids.map(String) }, deletedAt: null },
      include: ACTIVE_ASSETS,
    });
    return rows.map((row) => this.modelFromPrisma(row));
  }

  // @todo: why do this way?
  async softDeleteAsset(mediaId: Id, assetId: Id): Promise<void> {
    const id = assetId.toString();
    const media = await this.prisma.$transaction(async (transaction) => {
      const asset = await transaction.mediaAsset.findUnique({
        where: { id, media: { id: mediaId.toString() } },
        select: { mediaId: true, deletedAt: true },
      });
      if (!asset) throw new EntityNotFoundException('Media asset not found');
      if (asset.deletedAt) return;

      const removedAt = dayjs();

      // Lock the parent before counting assets so concurrent deletions can detect the last file.
      const parent = await transaction.media.updateMany({
        where: { internalId: asset.mediaId, deletedAt: null },
        data: { updatedAt: removedAt.toDate() },
      });
      if (!parent.count) return;

      const row = await transaction.media.findUniqueOrThrow({
        where: { internalId: asset.mediaId },
        include: ACTIVE_ASSETS,
      });
      if (!row.assets.some((current) => current.id === id)) return;

      const model = this.modelFromPrisma(row);
      model.removeAsset(assetId, removedAt);
      await transaction.mediaAsset.update({
        where: { id },
        data: { deletedAt: removedAt.toDate() },
      });
      if (model.isDeleted()) {
        await transaction.media.update({
          where: { internalId: asset.mediaId },
          data: { deletedAt: removedAt.toDate(), updatedAt: removedAt.toDate() },
        });
      }

      return model;
    });

    if (media) await this.publishAndSyncCache(media);
  }

  async findAssetMimeType(path: string, userId: Id): Promise<MediaMimeType | null> {
    const asset = await this.prisma.mediaAsset.findUnique({
      where: { path, deletedAt: null, media: { userId: userId.toString(), deletedAt: null } },
      select: { mimeType: true },
    });
    return (asset?.mimeType as MediaMimeType | undefined) ?? null;
  }

  async listIds(page: number, perPage: number, userId?: Id): Promise<string[]> {
    const rows = await this.prisma.media.findMany({
      where: { userId: userId?.toString(), deletedAt: null },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: { id: true },
      skip: (page - 1) * perPage,
      take: perPage,
    });
    return rows.map((row) => row.id);
  }

  count(userId?: Id): Promise<number> {
    return this.prisma.media.count({ where: { userId: userId?.toString(), deletedAt: null } });
  }

  private modelFromPrisma(row: PrismaMediaWithAssets): MediaModel {
    const assets = row.assets.map(
      (asset) =>
        new MediaAssetModel(
          new Id(asset.id),
          asset.path,
          asset.fileSize,
          asset.mimeType as MediaMimeType,
          dayjs(asset.createdAt),
          asset.width !== null && asset.height !== null ? { width: asset.width, height: asset.height } : undefined,
        ),
    );

    return new MediaModel(
      row.internalId,
      new Id(row.id),
      row.title,
      PRISMA_TO_MEDIA_TYPE[row.type],
      new Id(row.userId),
      dayjs(row.createdAt),
      dayjs(row.updatedAt),
      assets,
      row.deletedAt ? dayjs(row.deletedAt) : undefined,
    );
  }
}
