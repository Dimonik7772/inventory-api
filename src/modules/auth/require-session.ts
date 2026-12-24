import type { RequestHandler } from 'express';
import type { Types } from 'mongoose';
import { HttpError } from '../../http/errors.ts';
import { ACCESS_COOKIE, readCookie } from './cookies.ts';
import { findSessionByAccessToken } from './sessions.ts';
import { toUserResponse } from './user-response.ts';
import { User } from './user.model.ts';

/** The Session and its User, or a 401 when there is no Session or its User is gone. */
export async function requireSessionUser<S extends { userId: Types.ObjectId }>(
  session: S | null | undefined,
) {
  const user = session && (await User.findById(session.userId));
  if (!session || !user) {
    throw new HttpError(401, 'Authentication required');
  }

  return { session, user };
}

/** Rejects a request without a valid access token. Puts the current User in `res.locals.user`. */
export const requireSession: RequestHandler = async (req, res, next) => {
  const token = readCookie(req, ACCESS_COOKIE);
  const { user } = await requireSessionUser(token ? await findSessionByAccessToken(token) : null);

  res.locals.user = toUserResponse(user);
  next();
};
