import dayjs, { Dayjs } from 'dayjs';
import type { User, UserIncluded } from '@rawstack/api-client';
import MediaModel from '@/lib/model/media-model';

export default class UserModel {
  public readonly dateCreated: Dayjs;
  public readonly dateUpdated: Dayjs;

  constructor(
    public readonly id: string,
    public readonly email: string,
    public readonly roles: string[],
    dateCreated: string,
    dateUpdated: string,
    public readonly unverifiedEmail?: string,
    public readonly avatar?: MediaModel,
    public readonly mediaId?: string | null,
  ) {
    this.dateCreated = dayjs(dateCreated);
    this.dateUpdated = dayjs(dateUpdated);
  }

  get avatarUrl(): string | undefined {
    return this.avatar?.previewUrl;
  }

  get isAdmin(): boolean {
    return this.roles.includes('ADMIN');
  }

  get isVerified(): boolean {
    return this.roles.includes('VERIFIED_USER');
  }

  static createFromApiUser(user: User, included?: UserIncluded): UserModel {
    const media = user.mediaId ? included?.media[user.mediaId] : undefined;
    const avatar = media?.userId === user.id ? MediaModel.createFromApiMedia(media) : undefined;
    return new UserModel(
      user.id,
      user.email,
      user.roles,
      user.createdAt,
      user.updatedAt,
      user.unverifiedEmail,
      avatar,
      user.mediaId,
    );
  }
}
