import { type SessionOptions } from 'iron-session';

export interface SessionData {
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: string;
  userEmail?: string;
}

// Read the runtime secret when opening a session. Next.js also loads this
// module at build time when collecting route information.
export function getSessionOptions(): SessionOptions {
  const production = process.env.NODE_ENV === 'production';
  const secret = process.env.SESSION_SECRET;
  const hasValidSecret = secret !== undefined && secret.length >= 32;

  if (production && !hasValidSecret) {
    throw new Error('SESSION_SECRET must be at least 32 characters in production');
  }

  return {
    password: hasValidSecret ? secret : 'dev-only-insecure-secret-do-not-use!!',
    cookieName: 'rs_session',
    cookieOptions: {
      httpOnly: true,
      secure: production,
      sameSite: 'lax',
      maxAge: process.env.SESSION_TTL ? parseInt(process.env.SESSION_TTL, 10) : 60 * 60 * 24,
      path: '/',
    },
  };
}
