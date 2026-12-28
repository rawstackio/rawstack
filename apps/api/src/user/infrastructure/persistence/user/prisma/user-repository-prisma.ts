import * as dayjs from 'dayjs';
import { Injectable } from '@nestjs/common';
import { Prisma, Roles, User } from '@generated/prisma';
import { PrismaClientKnownRequestError } from '@prisma/client-runtime-utils';
import { UserRepositoryInterface } from '~/user/domain/model/user/user-repository.interface';
import { UserModel } from '~/user/domain/model/user/user.model';
import BaseRepositoryPrisma from '~/common/infrastructure/persistence/prisma/base-repository-prisma';
import { EntityNotFoundException } from '~/common/domain/exception/entity-not-found.exception';
import { ConflictException } from '~/common/domain/exception/conflict.exception';
import { UserRoles } from '~/common/domain/enum/user-roles';
import { Id } from '~/common/domain/model/value-object/id';
import { Email } from '~/common/domain/model/value-object/email';
import { UnprocessableEntityException } from '~/common/domain/exception/unprocessable-entity.exception';

@Injectable()
export class UserRepositoryPrisma extends BaseRepositoryPrisma implements UserRepositoryInterface {
  async persist(user: UserModel): Promise<UserModel> {
    return await this.saveAndPublish<UserModel>(user, async (user) => {
      try {
        // update
        if (user.internalId) {
          const data: Prisma.UserUncheckedUpdateInput = {
            id: user.id.toString(),
            email: user.email.toString(),
            unverifiedEmail: user.unverifiedEmail?.toString() || null,
            roles: user.roles as Roles[],
            createdAt: user.createdAt.toDate(),
            updatedAt: user.updatedAt.toDate(),
            deletedAt: user.deletedAt?.toDate(),
            hash: user.password,
            ...(user.avatarMediaChanged && { mediaId: user.mediaId?.toString() ?? null }),
          };

          const updatedUser = await this.prisma.user.update({
            where: { id: user.id.toString() },
            data,
          });
          user.restoreAvatar(updatedUser.mediaId ? new Id(updatedUser.mediaId) : null);
        }
        // create
        else {
          if (!user.password) {
            throw new UnprocessableEntityException('User password is required for creation');
          }

          const data: Prisma.UserCreateInput = {
            id: user.id.toString(),
            email: user.email.toString(),
            unverifiedEmail: user.unverifiedEmail?.toString() || null,
            hash: user.password,
            roles: user.roles as Roles[],
            createdAt: user.createdAt.toDate(),
            updatedAt: user.updatedAt.toDate(),
          };

          const prismaUser = await this.prisma.user.create({
            data,
          });

          this.modelFromPrisma(prismaUser, user);
        }

        return user;
      } catch (error: unknown) {
        if (error instanceof PrismaClientKnownRequestError) {
          if (error.code === 'P2002') {
            throw new ConflictException(`a user with the email "${user.email.toString()}" already exists`);
          }
        }
        throw error;
      }
    });
  }

  async findById(id: Id): Promise<UserModel> {
    const user = await this.prisma.user.findUnique({
      where: { id: id.toString() },
    });

    if (!user || user.deletedAt) {
      throw new EntityNotFoundException(`User with id ${id.toString()} not found`);
    }

    return this.modelFromPrisma(user);
  }

  async findByIds(ids: Id[]): Promise<UserModel[]> {
    const rows = await this.prisma.user.findMany({
      where: { id: { in: ids.map(String) }, deletedAt: null },
    });

    return rows.map((row) => this.modelFromPrisma(row));
  }

  async listIds(
    page: number,
    perPage: number,
    q?: string,
    role?: UserRoles,
    orderBy?: string,
    order?: string,
    hasAvatar?: boolean,
  ): Promise<string[]> {
    const where = this.listQueryWhereClause(q, role, hasAvatar);

    const users = await this.prisma.user.findMany({
      skip: (page - 1) * perPage,
      take: perPage,
      where,
      select: {
        id: true,
      },
      orderBy: orderBy
        ? {
            [orderBy]: order?.toLowerCase() === 'asc' ? 'asc' : 'desc',
          }
        : { createdAt: 'desc' },
    });

    return users.map((user) => user.id);
  }

  async count(q?: string, role?: UserRoles, hasAvatar?: boolean): Promise<number> {
    const where = this.listQueryWhereClause(q, role, hasAvatar);
    return this.prisma.user.count({
      where,
    });
  }

  private listQueryWhereClause(q?: string, role?: UserRoles, hasAvatar?: boolean): Prisma.UserWhereInput {
    let where: Prisma.UserWhereInput = { deletedAt: null };

    if (q) {
      where = {
        deletedAt: null,
        email: {
          contains: q,
          mode: 'insensitive',
        },
      };
    }

    if (role) {
      where = { ...where, roles: { has: role } };
    }

    if (hasAvatar) {
      where.avatarMedia = {
        deletedAt: null,
        type: 'IMAGE',
        assets: { some: { deletedAt: null, mimeType: { startsWith: 'image/' } } },
      };
    }

    return where;
  }

  async existsByEmail(email: Email): Promise<boolean> {
    return this.prisma.user
      .count({
        where: { email: email.toString() },
      })
      .then((count) => count > 0);
  }

  protected modelFromPrisma(prismaUser: User, existing?: UserModel): UserModel {
    const user = new UserModel(
      prismaUser.internalId,
      new Id(prismaUser.id),
      new Email(prismaUser.email),
      prismaUser.roles as UserRoles[],
      dayjs(prismaUser.createdAt),
      dayjs(prismaUser.updatedAt),
      prismaUser.unverifiedEmail ? new Email(prismaUser.unverifiedEmail) : null,
      prismaUser.deletedAt ? dayjs(prismaUser.deletedAt) : undefined,
      prismaUser.mediaId ? new Id(prismaUser.mediaId) : null,
    );

    if (existing) {
      existing.merge(user);
      return existing;
    }

    return user;
  }
}
