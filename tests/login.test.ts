import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.ts';
import { Session } from '../src/modules/auth/session.model.ts';
import { setCookies } from './support/cookies.ts';
import { useTestDatabase } from './support/database.ts';

const credentials = { email: 'anna@example.com', password: 'correct horse' };

useTestDatabase();

/** An app with one registered User. */
async function registeredApp() {
  const app = createApp();
  const registered = await request(app).post('/auth/register').send(credentials);

  return { app, registered };
}

describe('POST /auth/login', () => {
  it('responds 200 with the id and email, and sets cookies of a working Session', async () => {
    const { app, registered } = await registeredApp();

    const res = await request(app).post('/auth/login').send(credentials);

    expect(res.status).toBe(200);
    expect(res.body).toEqual(registered.body);
    const { access_token, refresh_token } = setCookies(res);
    expect(access_token.attributes).toContain('Path=/');
    expect(refresh_token.attributes).toContain('Path=/auth');
    const me = await request(app).get('/auth/me').set('Cookie', access_token.pair);
    expect(me.body).toEqual(registered.body);
  });
});

describe('login input and failures', () => {
  it('ignores the letter case and surrounding spaces of the email', async () => {
    const { app } = await registeredApp();

    const res = await request(app)
      .post('/auth/login')
      .send({ ...credentials, email: '  Anna@Example.COM ' });

    expect(res.status).toBe(200);
  });

  it.each([
    ['a wrong email', { ...credentials, email: 'bob@example.com' }],
    ['a wrong password', { ...credentials, password: 'wrong horse' }],
    ['a password with extra spaces', { ...credentials, password: ' correct horse ' }],
  ])('responds the same 401 to %s', async (_case, body) => {
    const { app } = await registeredApp();

    const res = await request(app).post('/auth/login').send(body);

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: { message: 'Wrong email or password' } });
    expect(res.get('Set-Cookie')).toBeUndefined();
  });

  it.each([
    ['a bad email', { ...credentials, email: 'anna' }],
    ['a short password', { ...credentials, password: 'x'.repeat(7) }],
    ['a missing password', { email: credentials.email }],
    ['an unknown field', { ...credentials, admin: true }],
  ])('responds 400 to %s', async (_case, body) => {
    const res = await request(createApp()).post('/auth/login').send(body);

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: { message: expect.any(String) } });
    expect(res.get('Set-Cookie')).toBeUndefined();
  });
});

// A Session is alive while its access token is accepted.
describe('the Session the client already holds', () => {
  const other = { email: 'bob@example.com', password: 'battery staple' };

  function me(app: ReturnType<typeof createApp>, cookie: string) {
    return request(app).get('/auth/me').set('Cookie', cookie);
  }

  it.each([
    ['login', '/auth/login', credentials],
    ['register', '/auth/register', other],
  ])('is deleted by a successful %s', async (_case, path, body) => {
    const { app, registered } = await registeredApp();
    const { access_token, refresh_token } = setCookies(registered);

    const res = await request(app).post(path).set('Cookie', refresh_token.pair).send(body);

    expect((await me(app, access_token.pair)).status).toBe(401);
    expect((await me(app, setCookies(res).access_token.pair)).status).toBe(200);
  });

  it.each([
    ['login with a wrong password', '/auth/login', { ...credentials, password: 'wrong horse' }],
    ['login with invalid input', '/auth/login', { email: credentials.email }],
    ['register with a taken email', '/auth/register', credentials],
    ['register with invalid input', '/auth/register', { email: other.email }],
  ])('survives a failed %s', async (_case, path, body) => {
    const { app, registered } = await registeredApp();
    const { access_token, refresh_token } = setCookies(registered);

    const res = await request(app).post(path).set('Cookie', refresh_token.pair).send(body);

    expect(res.ok).toBe(false);
    expect((await me(app, access_token.pair)).status).toBe(200);
  });

  it('survives a login that fails to create the new Session', async () => {
    const { app, registered } = await registeredApp();
    const { access_token, refresh_token } = setCookies(registered);
    // The error handler logs the failure; keep it out of the test output.
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const create = vi.spyOn(Session, 'create').mockRejectedValueOnce(new Error('no database'));

    const res = await request(app)
      .post('/auth/login')
      .set('Cookie', refresh_token.pair)
      .send(credentials);
    create.mockRestore();
    log.mockRestore();

    expect(res.status).toBe(500);
    expect((await me(app, access_token.pair)).status).toBe(200);
  });

  it('is the only one deleted: Sessions on other devices keep working', async () => {
    const { app, registered } = await registeredApp();
    const phone = setCookies(registered);
    const laptop = setCookies(await request(app).post('/auth/login').send(credentials));

    await request(app)
      .post('/auth/login')
      .set('Cookie', laptop.refresh_token.pair)
      .send(credentials);

    expect((await me(app, phone.access_token.pair)).status).toBe(200);
    expect((await me(app, laptop.access_token.pair)).status).toBe(401);
  });
});
