import request from 'supertest';
import { createApp } from '../../src/app.ts';

export const credentials = { email: 'anna@example.com', password: 'correct horse' };

export function register(app: ReturnType<typeof createApp>, body: object = credentials) {
  return request(app).post('/auth/register').send(body);
}

/** An app with one registered User. */
export async function registeredApp() {
  const app = createApp();
  const registered = await register(app);

  return { app, registered };
}

/** An app with one logged-in User, as a client that keeps its cookies. */
export async function loggedInClient() {
  const client = request.agent(createApp());
  const registered = await client.post('/auth/register').send(credentials);

  return { client, user: registered.body as { id: string; email: string } };
}
