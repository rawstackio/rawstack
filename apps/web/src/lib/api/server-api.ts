import { createSessionApi } from './session-api';
import UserModel from '../model/user-model';

export async function getServerUser(): Promise<UserModel | null> {
  const ctx = await createSessionApi({ writeSession: false });
  if (!ctx) return null;

  try {
    const { data } = await ctx.api.user.getCurrentUser();
    const user = UserModel.createFromApiUser(data.item, data.included);
    // Client components can only receive plain objects, so spread the nested model too.
    return { ...user, avatar: user.avatar && { ...user.avatar } };
  } catch {
    return null;
  }
}
