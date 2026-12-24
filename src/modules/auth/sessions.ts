import type { Types } from 'mongoose';
import { Session } from './session.model.ts';
import { generateToken, hashToken } from './tokens.ts';

const SESSION_LIFETIME_MS = 24 * 60 * 60 * 1000;
const ACCESS_LIFETIME_MS = 15 * 60 * 1000;

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  accessExpiresAt: Date;
  sessionExpiresAt: Date;
}

/**
 * New tokens for a Session that ends at `sessionExpiresAt`: the pair for the client and the
 * fields to store on the Session.
 */
export function issueTokenPair(sessionExpiresAt: Date) {
  const accessToken = generateToken();
  const refreshToken = generateToken();
  const accessExpiresAt = new Date(
    Math.min(Date.now() + ACCESS_LIFETIME_MS, sessionExpiresAt.getTime()),
  );
  const tokens: TokenPair = { accessToken, refreshToken, accessExpiresAt, sessionExpiresAt };

  return {
    tokens,
    stored: {
      accessTokenHash: hashToken(accessToken),
      refreshTokenHash: hashToken(refreshToken),
      accessExpiresAt,
    },
  };
}

export async function createSession(userId: Types.ObjectId): Promise<TokenPair> {
  const expiresAt = new Date(Date.now() + SESSION_LIFETIME_MS);
  const { tokens, stored } = issueTokenPair(expiresAt);
  await Session.create({ userId, expiresAt, ...stored });

  return tokens;
}

/** Deletes the Session that holds this refresh token, if there is one. */
export async function deleteSessionByRefreshToken(refreshToken: string | undefined): Promise<void> {
  if (refreshToken) {
    await Session.deleteOne({ refreshTokenHash: hashToken(refreshToken) });
  }
}
