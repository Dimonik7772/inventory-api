import { Router, type Request, type Response } from 'express';
import type { Types } from 'mongoose';
import { createSessionCookies, readCookie, REFRESH_COOKIE } from './cookies.ts';
import { hashPassword } from './password.ts';
import { requireSession } from './require-session.ts';
import { credentialsSchema } from './schemas.ts';
import { createSession, deleteSession } from './sessions.ts';
import { toUserResponse } from './user-response.ts';
import { createUser, findUserByCredentials } from './users.ts';
import { validateBody } from './validate.ts';

export function createAuthRouter({ secureCookies }: { secureCookies: boolean }) {
  const router = Router();
  const cookies = createSessionCookies(secureCookies);

  /** Replaces the Session the client already holds, if any, with a new one. */
  async function startSession(req: Request, res: Response, userId: Types.ObjectId) {
    const heldToken = readCookie(req, REFRESH_COOKIE);
    if (heldToken) {
      await deleteSession(heldToken);
    }
    cookies.set(res, await createSession(userId));
  }

  router.post('/register', async (req, res) => {
    const { email, password } = validateBody(credentialsSchema, req.body);
    const user = await createUser(email, await hashPassword(password));
    await startSession(req, res, user._id);

    res.status(201).json(toUserResponse(user));
  });

  router.post('/login', async (req, res) => {
    const { email, password } = validateBody(credentialsSchema, req.body);
    const user = await findUserByCredentials(email, password);
    await startSession(req, res, user._id);

    res.json(toUserResponse(user));
  });

  router.get('/me', requireSession, (_req, res) => {
    res.json(res.locals.user);
  });

  return router;
}
