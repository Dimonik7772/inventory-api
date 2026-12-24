import type { CookieOptions, Request, Response } from 'express';
import type { TokenPair } from './sessions.ts';

export const ACCESS_COOKIE = 'access_token';
export const REFRESH_COOKIE = 'refresh_token';

export function readCookie(req: Request, name: string): string | undefined {
  // cookie-parser turns a `j:` value into an object, so the type is not guaranteed.
  const value: unknown = req.cookies[name];
  return typeof value === 'string' ? value : undefined;
}

export function createSessionCookies(secure: boolean) {
  const base: CookieOptions = { httpOnly: true, sameSite: 'lax', secure };
  const access: CookieOptions = { ...base, path: '/' };
  const refresh: CookieOptions = { ...base, path: '/auth' };

  return {
    set(res: Response, tokens: TokenPair): void {
      res.cookie(ACCESS_COOKIE, tokens.accessToken, {
        ...access,
        expires: tokens.accessExpiresAt,
      });
      res.cookie(REFRESH_COOKIE, tokens.refreshToken, {
        ...refresh,
        expires: tokens.sessionExpiresAt,
      });
    },
    clear(res: Response): void {
      res.clearCookie(ACCESS_COOKIE, access);
      res.clearCookie(REFRESH_COOKIE, refresh);
    },
  };
}
