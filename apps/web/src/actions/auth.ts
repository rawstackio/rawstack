'use server';

import { cookies } from 'next/headers';
import { getIronSession } from 'iron-session';
import { type UserResponse } from '@rawstack/api-client';
import { getSessionOptions, type SessionData } from '@/lib/session';
import { Api } from '@/lib/api/api';
import DefaultApi from '@/lib/api/api';
import { createSessionApi } from '@/lib/api/session-api';
import { ApiError } from '@/lib/api/exception/errors';

// ─── Helpers ────────────────────────────────────────────────────────────────

async function saveSession(
  accessToken: string,
  refreshToken: string,
  expiresAt: string,
  userEmail: string,
): Promise<void> {
  const cookieStore = await cookies();
  const session = await getIronSession<SessionData>(cookieStore, getSessionOptions());
  session.accessToken = accessToken;
  session.refreshToken = refreshToken;
  session.expiresAt = expiresAt;
  session.userEmail = userEmail;
  await session.save();
}

async function getCurrentUserWithToken(accessToken: string): Promise<UserResponse> {
  const api = new Api();
  api.accessToken = accessToken;
  const { data } = await api.user.getCurrentUser();
  return data;
}

// ─── Actions ────────────────────────────────────────────────────────────────

export type LoginResult =
  | ({ ok: true } & UserResponse)
  | { ok: false; error: { statusCode: number; type: string; message: string } };

export async function login(email: string, password: string): Promise<LoginResult> {
  const normalizedEmail = email.toLowerCase();
  try {
    const { data } = await DefaultApi.auth.createToken({ email: normalizedEmail, password });
    const tokens = data.item as { accessToken: string; refreshToken: string; expiresAt: string };

    await saveSession(tokens.accessToken, tokens.refreshToken, tokens.expiresAt, normalizedEmail);

    const user = await getCurrentUserWithToken(tokens.accessToken);
    return { ok: true, ...user };
  } catch (err) {
    if (err instanceof ApiError) {
      return { ok: false, error: { statusCode: err.statusCode, type: err.type, message: err.message } };
    }
    return { ok: false, error: { statusCode: 500, type: 'UNKNOWN_ERROR', message: 'Something went wrong' } };
  }
}

export async function autoLogin(email: string, token: string): Promise<LoginResult> {
  const normalizedEmail = email.toLowerCase();
  try {
    const { data } = await DefaultApi.auth.createToken({ email: normalizedEmail, refreshToken: token });
    const tokens = data.item as { accessToken: string; refreshToken: string; expiresAt: string };

    await saveSession(tokens.accessToken, tokens.refreshToken, tokens.expiresAt, normalizedEmail);

    const user = await getCurrentUserWithToken(tokens.accessToken);
    return { ok: true, ...user };
  } catch (err) {
    if (err instanceof ApiError) {
      return { ok: false, error: { statusCode: err.statusCode, type: err.type, message: err.message } };
    }
    return { ok: false, error: { statusCode: 500, type: 'UNKNOWN_ERROR', message: 'Something went wrong' } };
  }
}

export async function logout(): Promise<void> {
  const cookieStore = await cookies();
  const session = await getIronSession<SessionData>(cookieStore, getSessionOptions());

  await session.destroy();
}

export async function getMe(): Promise<UserResponse | null> {
  const ctx = await createSessionApi({ writeSession: true });
  if (!ctx) return null;
  try {
    const { data } = await ctx.api.user.getCurrentUser();
    return data;
  } catch {
    return null;
  }
}

export type RegisterResult =
  | ({ ok: true } & UserResponse)
  | { ok: false; error: { statusCode: number; type: string; message: string } };

export async function register(email: string, password: string): Promise<RegisterResult> {
  const normalizedEmail = email.toLowerCase();

  try {
    const { data: userData } = await DefaultApi.user.createUser({ email: normalizedEmail, password });
    const { data: tokenData } = await DefaultApi.auth.createToken({ email: normalizedEmail, password });

    const tokens = tokenData.item as { accessToken: string; refreshToken: string; expiresAt: string };

    await saveSession(tokens.accessToken, tokens.refreshToken, tokens.expiresAt, normalizedEmail);

    return { ok: true, ...userData };
  } catch (err) {
    if (err instanceof ApiError) {
      return { ok: false, error: { statusCode: err.statusCode, type: err.type, message: err.message } };
    }
    return { ok: false, error: { statusCode: 500, type: 'UNKNOWN_ERROR', message: 'Something went wrong' } };
  }
}
