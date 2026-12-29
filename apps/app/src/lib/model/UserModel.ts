import type { User, UserIncluded } from '@rawstack/api-client';
import MediaModel from './MediaModel';

export default class UserModel {
  constructor(
    public readonly id: string,
    public readonly email: string,
    public readonly roles: string[] = [],
    public readonly unverifiedEmail?: string,
    public readonly avatar?: MediaModel,
    public readonly mediaId?: string | null,
  ) {}

  static createFromApiUser(user: User, included?: UserIncluded): UserModel {
    const media = user.mediaId ? included?.media[user.mediaId] : undefined;
    const avatar = media?.userId === user.id ? MediaModel.createFromApiMedia(media) : undefined;
    return new UserModel(user.id, user.email, user.roles, user.unverifiedEmail, avatar, user.mediaId);
  }

  get isVerified(): boolean {
    if (!this.unverifiedEmail) {
      return true;
    } else {
      return this.email !== this.unverifiedEmail;
    }
  }
}
