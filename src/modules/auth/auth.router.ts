import { Router } from 'express';
import { createSessionCookies, readCookie, REFRESH_COOKIE } from './cookies.ts';
import { hashPassword } from './password.ts';
import { requireSession } from './require-session.ts';
import { credentialsSchema } from './schemas.ts';
import { createSession, deleteSessionByRefreshToken } from './sessions.ts';
import { toUserResponse } from './user-response.ts';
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
