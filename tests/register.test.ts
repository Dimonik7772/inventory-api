import mongoose from 'mongoose';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.ts';
import { setCookies } from './support/cookies.ts';
import { useTestDatabase } from './support/database.ts';

const credentials = { email: 'anna@example.com', password: 'correct horse' };

useTestDatabase();

function register(body: object = credentials, app = createApp()) {
  return request(app).post('/auth/register').send(body);
}

describe('POST /auth/register', () => {
  it('creates a User and responds 201 with the id and email only', async () => {
    const res = await register();

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ id: expect.any(String), email: 'anna@example.com' });
  });

  it('sets HttpOnly, SameSite=Lax token cookies', async () => {
    const { access_token, refresh_token } = setCookies(await register());

    expect(access_token.attributes).toEqual(
      expect.arrayContaining(['HttpOnly', 'SameSite=Lax', 'Path=/']),
    );
    expect(refresh_token.attributes).toEqual(
      expect.arrayContaining(['HttpOnly', 'SameSite=Lax', 'Path=/auth']),
    );
    expect(access_token.attributes).not.toContain('Secure');
    expect(refresh_token.attributes).not.toContain('Secure');
    expect(access_token.value).not.toBe(refresh_token.value);
  });

  it('marks the cookies Secure in production', async () => {
    const res = await register(credentials, createApp({ isProduction: true }));
    const { access_token, refresh_token } = setCookies(res);

    expect(access_token.attributes).toContain('Secure');
    expect(refresh_token.attributes).toContain('Secure');
  });
});

describe('GET /auth/me', () => {
  it('returns the User who just registered', async () => {
    const app = createApp();
    const registered = await register(credentials, app);
    const { access_token } = setCookies(registered);

    const res = await request(app).get('/auth/me').set('Cookie', access_token.pair);

    expect(res.status).toBe(200);
    expect(res.body).toEqual(registered.body);
  });
});

describe('registration input', () => {
  it('trims and lowercases the email', async () => {
    const res = await register({ ...credentials, email: '  Anna@Example.COM ' });

    expect(res.body.email).toBe('anna@example.com');
  });

  it.each([8, 128])('accepts a password of %i characters', async (length) => {
    const res = await register({ ...credentials, password: 'x'.repeat(length) });

    expect(res.status).toBe(201);
  });

  it.each([
    ['a bad email', { ...credentials, email: 'anna' }],
    ['a short password', { ...credentials, password: 'x'.repeat(7) }],
    ['a long password', { ...credentials, password: 'x'.repeat(129) }],
    ['a password that is not a string', { ...credentials, password: 12345678 }],
    ['a missing email', { password: credentials.password }],
    ['a missing password', { email: credentials.email }],
    ['an unknown field', { ...credentials, admin: true }],
    ['an array', [credentials]],
  ])('responds 400 to %s', async (_case, body) => {
    const res = await register(body);

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: { message: expect.any(String) } });
    expect(res.get('Set-Cookie')).toBeUndefined();
  });

  it('responds 400 to a request without a body', async () => {
    const res = await request(createApp()).post('/auth/register');

    expect(res.status).toBe(400);
  });

  it('responds 409 to a taken email, however it is typed', async () => {
    await register();

    const res = await register({ ...credentials, email: ' ANNA@example.com' });

    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: { message: 'Email is already taken' } });
    expect(res.get('Set-Cookie')).toBeUndefined();
  });

  it('creates one User from parallel requests with the same email', async () => {
    const app = createApp();

    const responses = await Promise.all([1, 2, 3, 4, 5].map(() => register(credentials, app)));

    expect(responses.map((res) => res.status).sort()).toEqual([201, 409, 409, 409, 409]);
  });
});

describe('stored data', () => {
  it('holds no plain password or token', async () => {
    const { access_token, refresh_token } = setCookies(await register());

    const { users, sessions } = mongoose.connection.collections;
    const stored = JSON.stringify([await users.find().toArray(), await sessions.find().toArray()]);

    expect(stored).toContain('anna@example.com');
    expect(stored).not.toContain(credentials.password);
    expect(stored).not.toContain(access_token.value);
    expect(stored).not.toContain(refresh_token.value);
  });
});

describe('expiry', () => {
  const start = new Date('2030-01-01T12:00:00Z');

  afterEach(() => {
    vi.useRealTimers();
  });

  function freezeClock() {
    vi.useFakeTimers({ toFake: ['Date'], now: start });
  }

  it('sets each cookie to expire with its token', async () => {
    freezeClock();

    const { access_token, refresh_token } = setCookies(await register());

    expect(access_token.attributes).toContain('Expires=Tue, 01 Jan 2030 12:15:00 GMT');
    expect(refresh_token.attributes).toContain('Expires=Wed, 02 Jan 2030 12:00:00 GMT');
  });

  it('accepts the access token for 15 minutes and no longer', async () => {
    freezeClock();
    const app = createApp();
    const { access_token } = setCookies(await register(credentials, app));
    const me = () => request(app).get('/auth/me').set('Cookie', access_token.pair);

    vi.setSystemTime(start.getTime() + 15 * 60 * 1000 - 1);
    expect((await me()).status).toBe(200);

    vi.setSystemTime(start.getTime() + 15 * 60 * 1000);
    expect((await me()).status).toBe(401);
  });
});

describe('GET /auth/me without a valid access token', () => {
  it.each([
    ['no cookie', ''],
    ['an unknown token', 'access_token=unknown'],
    ['a cookie that is not a string', 'access_token=j:{"a":1}'],
  ])('responds 401 to %s', async (_case, cookie) => {
    await register();

    const res = await request(createApp()).get('/auth/me').set('Cookie', cookie);

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: { message: 'Authentication required' } });
  });

  it('does not accept the refresh token as an access token', async () => {
    const { refresh_token } = setCookies(await register());

    const res = await request(createApp())
      .get('/auth/me')
      .set('Cookie', `access_token=${refresh_token.value}`);

    expect(res.status).toBe(401);
  });
});
