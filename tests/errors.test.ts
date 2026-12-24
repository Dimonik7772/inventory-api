import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.ts';
import { errorHandler } from '../src/http/errors.ts';

describe('HTTP error handling', () => {
  it('responds 404 in JSON to an unknown path', async () => {
    const res = await request(createApp()).get('/unknown');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: { message: 'Not found' } });
  });

  it('responds 400 in JSON to a malformed body', async () => {
    const res = await request(createApp())
      .post('/unknown')
      .set('Content-Type', 'application/json')
      .send('{');

    expect(res.status).toBe(400);
    expect(res.body.error.message).toEqual(expect.any(String));
  });

  it('hides details of an unexpected error', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const app = express();
    app.get('/fail', () => {
      throw new Error('secret detail');
    });
    app.use(errorHandler);

    const res = await request(app).get('/fail');

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: { message: 'Internal server error' } });
    expect(log).toHaveBeenCalledOnce();
    log.mockRestore();
  });
});
