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
function issueTokenPair(sessionExpiresAt: Date) {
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

/** The Session that accepts this access token now, if there is one. */
export async function findSessionByAccessToken(accessToken: string) {
  const now = new Date();

  return Session.findOne({
    accessTokenHash: hashToken(accessToken),
    accessExpiresAt: { $gt: now },
    expiresAt: { $gt: now },
  });
}

/** Replaces the token pair of the Session that holds `refreshToken`. */
export async function refreshSession(refreshToken: string) {
  const refreshTokenHash = hashToken(refreshToken);
  const session = await Session.findOne({ refreshTokenHash, expiresAt: { $gt: new Date() } });
  if (!session) {
    return null;
  }

  const { tokens, stored } = issueTokenPair(session.expiresAt);
  // Matching the old hash again makes the replacement atomic: of parallel requests, one wins.
  const { matchedCount } = await Session.updateOne(
    { _id: session._id, refreshTokenHash },
    { ...stored, previousRefreshTokenHash: refreshTokenHash },
  );

  return matchedCount === 1 ? { userId: session.userId, tokens } : null;
}

/** Deletes the Session that holds this refresh token or has just replaced it, if there is one. */
export async function deleteSessionByRefreshToken(refreshToken: string | undefined): Promise<void> {
  if (refreshToken) {
    const hash = hashToken(refreshToken);
    await Session.deleteOne({
      $or: [{ refreshTokenHash: hash }, { previousRefreshTokenHash: hash }],
    });
  }
}
