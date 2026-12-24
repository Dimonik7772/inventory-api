import type { RequestHandler } from 'express';
import { HttpError } from '../../http/errors.ts';
import { ACCESS_COOKIE, readCookie } from './cookies.ts';
import { Session } from './session.model.ts';
import { hashToken } from './tokens.ts';
import { toUserResponse } from './user-response.ts';
import { User } from './user.model.ts';

/** Rejects a request without a valid access token. Puts the current User in `res.locals.user`. */
export const requireSession: RequestHandler = async (req, res, next) => {
  const token = readCookie(req, ACCESS_COOKIE);
  const now = new Date();
  const session =
    token &&
    (await Session.findOne({
      accessTokenHash: hashToken(token),
      accessExpiresAt: { $gt: now },
      expiresAt: { $gt: now },
    }));
  const user = session && (await User.findById(session.userId));
  if (!user) {
    throw new HttpError(401, 'Authentication required');
  }

  res.locals.user = toUserResponse(user);
  next();
};
