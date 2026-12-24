import mongoose from 'mongoose';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.ts';
import { setCookies } from './support/cookies.ts';
import { useTestDatabase } from './support/database.ts';

const credentials = { email: 'anna@example.com', password: 'correct horse' };

useTestDatabase();

async function register() {
  const app = createApp();
  const res = await request(app).post('/auth/register').send(credentials);

  const { access_token, refresh_token } = setCookies(res);

  return { app, user: res.body, access_token, refresh_token };
}

function refresh(app: ReturnType<typeof createApp>, cookie: string) {
  return request(app).post('/auth/refresh').set('Cookie', cookie);
}

describe('POST /auth/refresh', () => {
  it('responds 200 with the User and sets a new pair of cookies', async () => {
    const { app, user, access_token, refresh_token } = await register();

    const res = await refresh(app, refresh_token.pair);

    expect(res.status).toBe(200);
    expect(res.body).toEqual(user);

    const next = setCookies(res);
    expect(next.access_token.value).not.toBe(access_token.value);
    expect(next.refresh_token.value).not.toBe(refresh_token.value);
    const me = await request(app).get('/auth/me').set('Cookie', next.access_token.pair);
    expect(me.body).toEqual(user);
  });
});

describe('rotation', () => {
  it('stops accepting the old access and refresh tokens at once', async () => {
    const { app, access_token, refresh_token } = await register();

    await refresh(app, refresh_token.pair);

    const me = await request(app).get('/auth/me').set('Cookie', access_token.pair);
    expect(me.status).toBe(401);
    expect((await refresh(app, refresh_token.pair)).status).toBe(401);
  });

  it('lets one refresh token work once for parallel requests', async () => {
    const { app, refresh_token } = await register();

    const responses = await Promise.all(
      [1, 2, 3, 4, 5].map(() => refresh(app, refresh_token.pair)),
    );

    expect(responses.map((res) => res.status).sort()).toEqual([200, 401, 401, 401, 401]);

    const winner = responses.find((res) => res.status === 200)!;
    const next = setCookies(winner);
    expect((await refresh(app, next.refresh_token.pair)).status).toBe(200);
  });
});

describe('Session end', () => {
  const start = new Date('2030-01-01T12:00:00Z').getTime();
  const sessionEnd = start + 24 * 60 * 60 * 1000;

  afterEach(() => {
    vi.useRealTimers();
  });

  function freezeClock() {
    vi.useFakeTimers({ toFake: ['Date'], now: start });
  }

  it('is not moved by a refresh: it comes 24 hours after creation', async () => {
    freezeClock();
    const { app, refresh_token } = await register();

    vi.setSystemTime(sessionEnd - 1);
    const last = await refresh(app, refresh_token.pair);
    expect(last.status).toBe(200);
    expect(setCookies(last).refresh_token.attributes).toContain(
      'Expires=Wed, 02 Jan 2030 12:00:00 GMT',
    );

    vi.setSystemTime(sessionEnd);
    expect((await refresh(app, setCookies(last).refresh_token.pair)).status).toBe(401);
  });

  it('cuts the new access token short', async () => {
    freezeClock();
    const { app, refresh_token } = await register();

    vi.setSystemTime(sessionEnd - 60 * 1000);
    const next = setCookies(await refresh(app, refresh_token.pair));
    const me = () => request(app).get('/auth/me').set('Cookie', next.access_token.pair);
    expect(next.access_token.attributes).toContain('Expires=Wed, 02 Jan 2030 12:00:00 GMT');

    vi.setSystemTime(sessionEnd - 1);
    expect((await me()).status).toBe(200);

    vi.setSystemTime(sessionEnd);
    expect((await me()).status).toBe(401);
  });
});

describe('a rejected refresh', () => {
  it.each([
    ['no cookie', ''],
    ['an unknown token', 'refresh_token=unknown'],
    ['a cookie that is not a string', 'refresh_token=j:{"a":1}'],
  ])('responds 401 to %s and sets or clears no cookies', async (_case, cookie) => {
    const { app, refresh_token } = await register();

    const res = await refresh(app, cookie);

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: { message: 'Authentication required' } });
    expect(res.get('Set-Cookie')).toBeUndefined();
    expect((await refresh(app, refresh_token.pair)).status).toBe(200);
  });

  it('keeps the Session when an old refresh token is reused', async () => {
    const { app, refresh_token } = await register();
    const next = setCookies(await refresh(app, refresh_token.pair));

    const res = await refresh(app, refresh_token.pair);

    expect(res.status).toBe(401);
    expect(res.get('Set-Cookie')).toBeUndefined();
    expect((await refresh(app, next.refresh_token.pair)).status).toBe(200);
  });

  it('deletes no Session and clears no cookies when the refresh token is expired', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const { app, refresh_token } = await register();
    vi.advanceTimersByTime(24 * 60 * 60 * 1000);

    const res = await refresh(app, refresh_token.pair);
    vi.useRealTimers();

    expect(res.status).toBe(401);
    expect(res.get('Set-Cookie')).toBeUndefined();
    // No request can tell an expired Session from a deleted one, so look in the database.
    expect(await mongoose.connection.collections.sessions.countDocuments()).toBe(1);
  });
});
