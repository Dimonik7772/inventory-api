import { Router } from 'express';
import { HttpError } from '../../http/errors.ts';
import { createSessionCookies, readCookie, REFRESH_COOKIE } from './cookies.ts';
import { hashPassword } from './password.ts';
import { requireSession } from './require-session.ts';
import { credentialsSchema } from './schemas.ts';
import { createSession, deleteSessionByRefreshToken, refreshSession } from './sessions.ts';
import { toUserResponse } from './user-response.ts';
import { User } from './user.model.ts';
import { createUser } from './users.ts';
import { validateBody } from './validate.ts';

export function createAuthRouter({ secureCookies }: { secureCookies: boolean }) {
  const router = Router();
  const cookies = createSessionCookies(secureCookies);

  router.post('/register', async (req, res) => {
    const { email, password } = validateBody(credentialsSchema, req.body);
    const user = await createUser(email, await hashPassword(password));
    cookies.set(res, await createSession(user._id));

    res.status(201).json(toUserResponse(user));
  });

  router.post('/refresh', async (req, res) => {
    const token = readCookie(req, REFRESH_COOKIE);
    const session = token && (await refreshSession(token));
    const user = session && (await User.findById(session.userId));
    if (!user) {
      // No cookies are cleared: the loser of parallel refreshes must not erase the winner's.
      throw new HttpError(401, 'Authentication required');
    }
    cookies.set(res, session.tokens);

    res.json(toUserResponse(user));
  });

  router.post('/logout', async (req, res) => {
    await deleteSessionByRefreshToken(readCookie(req, REFRESH_COOKIE));

    cookies.clear(res);

    res.status(204).end();
  });

  router.get('/me', requireSession, (_req, res) => {
    res.json(res.locals.user);
  });

  return router;
}
