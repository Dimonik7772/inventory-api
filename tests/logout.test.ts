import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.ts';
import { credentials, register } from './support/auth.ts';
import { setCookies } from './support/cookies.ts';
import { useTestDatabase } from './support/database.ts';

useTestDatabase();

/** Registers a User and returns the cookies of the new Session. */
async function registerSession(app: ReturnType<typeof createApp>, email = credentials.email) {
  return setCookies(await register(app, { ...credentials, email }));
}

describe('POST /auth/logout', () => {
  it('responds 204 and the access token of the Session stops working', async () => {
    const app = createApp();
    const { access_token, refresh_token } = await registerSession(app);

    const res = await request(app).post('/auth/logout').set('Cookie', refresh_token.pair);

    expect(res.status).toBe(204);
    const me = await request(app).get('/auth/me').set('Cookie', access_token.pair);
    expect(me.status).toBe(401);
  });
});

describe('logout cookies', () => {
  it('clears both cookies', async () => {
    const app = createApp();
    const { refresh_token } = await registerSession(app);

    const res = await request(app).post('/auth/logout').set('Cookie', refresh_token.pair);

    const cleared = setCookies(res);
    expect(cleared.access_token.value).toBe('');
    expect(cleared.refresh_token.value).toBe('');
    expect(cleared.access_token.attributes).toEqual(
      expect.arrayContaining(['Path=/', 'Expires=Thu, 01 Jan 1970 00:00:00 GMT']),
    );
    expect(cleared.refresh_token.attributes).toEqual(
      expect.arrayContaining(['Path=/auth', 'Expires=Thu, 01 Jan 1970 00:00:00 GMT']),
    );
  });
});

describe('logout with an expired access token', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('still deletes the Session', async () => {
    const start = new Date('2030-01-01T12:00:00Z');
    vi.useFakeTimers({ toFake: ['Date'], now: start });
    const app = createApp();
    const { access_token, refresh_token } = await registerSession(app);
    vi.setSystemTime(start.getTime() + 15 * 60 * 1000);

    const res = await request(app)
      .post('/auth/logout')
      .set('Cookie', [access_token.pair, refresh_token.pair]);

    expect(res.status).toBe(204);
    // Back before the access expiry: only a deleted Session can reject the token now.
    vi.setSystemTime(start);
    const me = await request(app).get('/auth/me').set('Cookie', access_token.pair);
    expect(me.status).toBe(401);
  });
});

describe('logout without a Session', () => {
  it.each([
    ['no cookie', ''],
    ['an unknown refresh token', 'refresh_token=unknown'],
    ['a refresh cookie that is not a string', 'refresh_token=j:{"a":1}'],
  ])('responds 204 and clears the cookies with %s', async (_case, cookie) => {
    const res = await request(createApp()).post('/auth/logout').set('Cookie', cookie);

    expect(res.status).toBe(204);
    expect(Object.keys(setCookies(res))).toEqual(['access_token', 'refresh_token']);
  });

  it('responds 204 to a second logout of the same Session', async () => {
    const app = createApp();
    const { refresh_token } = await registerSession(app);
    const logout = () => request(app).post('/auth/logout').set('Cookie', refresh_token.pair);
    await logout();

    const res = await logout();

    expect(res.status).toBe(204);
    expect(Object.keys(setCookies(res))).toEqual(['access_token', 'refresh_token']);
  });
});

describe('logout and other Sessions', () => {
  it('leaves them working', async () => {
    const app = createApp();
    const anna = await registerSession(app);
    const boris = await registerSession(app, 'boris@example.com');

    await request(app).post('/auth/logout').set('Cookie', anna.refresh_token.pair);

    const res = await request(app).get('/auth/me').set('Cookie', boris.access_token.pair);
    expect(res.status).toBe(200);
  });
});

describe('logout of one of two Sessions of the same User', () => {
  it('keeps the other one working', async () => {
    const app = createApp();
    const phone = await registerSession(app);
    const laptop = setCookies(await request(app).post('/auth/login').send(credentials));

    await request(app).post('/auth/logout').set('Cookie', phone.refresh_token.pair);

    const me = (cookie: string) => request(app).get('/auth/me').set('Cookie', cookie);
    expect((await me(phone.access_token.pair)).status).toBe(401);
    expect((await me(laptop.access_token.pair)).status).toBe(200);
    const refreshed = await request(app)
      .post('/auth/refresh')
      .set('Cookie', laptop.refresh_token.pair);
    expect(refreshed.status).toBe(200);
  });
});

describe('refresh after logout', () => {
  it('responds 401 to the refresh token of the deleted Session', async () => {
    const app = createApp();
    const { refresh_token } = await registerSession(app);
    await request(app).post('/auth/logout').set('Cookie', refresh_token.pair);

    const res = await request(app).post('/auth/refresh').set('Cookie', refresh_token.pair);

    expect(res.status).toBe(401);
  });
});

// A logout or a new login sent while a refresh is running arrives with the replaced refresh token.
describe('the refresh token that a refresh has just replaced', () => {
  async function refreshedSession() {
    const app = createApp();
    const old = await registerSession(app);
    const fresh = setCookies(
      await request(app).post('/auth/refresh').set('Cookie', old.refresh_token.pair),
    );
    return { app, old, fresh };
  }

  it.each([
    ['logout', '/auth/logout', {}],
    ['login', '/auth/login', credentials],
  ])('still lets %s delete the Session', async (_case, path, body) => {
    const { app, old, fresh } = await refreshedSession();

    await request(app).post(path).set('Cookie', old.refresh_token.pair).send(body);

    const me = await request(app).get('/auth/me').set('Cookie', fresh.access_token.pair);
    expect(me.status).toBe(401);
    const res = await request(app).post('/auth/refresh').set('Cookie', fresh.refresh_token.pair);
    expect(res.status).toBe(401);
  });
});
