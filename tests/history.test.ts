import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.ts';
import { loggedInClient } from './support/auth.ts';
import { useTestDatabase } from './support/database.ts';

useTestDatabase();

async function newProduct() {
  const { client, user } = await loggedInClient();
  const create = async (sku: string) => {
    const { body } = await client.post('/products').send({ name: 'Flour', sku, unit: 'kg' });
    return `/products/${body.id}`;
  };
  const path = await create('FL-1');

  return {
    client,
    user,
    create,
    receipts: `${path}/receipts`,
    writeOffs: `${path}/write-offs`,
    movements: `${path}/movements`,
  };
}

describe('GET /products/:id/movements', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns the Stock Movements of that Product only, newest first', async () => {
    const { client, create, receipts, writeOffs, movements } = await newProduct();
    const other = await create('FL-2');
    const first = await client.post(receipts).send({ quantity: 5, comment: 'Delivery' });
    await client.post(`${other}/receipts`).send({ quantity: 9 });
    const second = await client.post(writeOffs).send({ quantity: 2 });

    const res = await client.get(movements);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      items: [second.body.movement, first.body.movement],
      page: 1,
      limit: 50,
      total: 2,
    });
  });

  it('splits the history into pages', async () => {
    const { client, receipts, movements } = await newProduct();
    for (const quantity of [1, 2, 3]) {
      await client.post(receipts).send({ quantity });
    }

    const res = await client.get(movements).query({ page: 2, limit: 2 });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ items: [{ quantity: 1 }], page: 2, limit: 2, total: 3 });
  });

  it('accepts a limit of 100', async () => {
    const { client, movements } = await newProduct();

    const res = await client.get(movements).query({ limit: 100 });

    expect(res.status).toBe(200);
    expect(res.body.limit).toBe(100);
  });

  it.each([
    'page=0',
    'page=-1',
    'page=1.5',
    'page=abc',
    'page=',
    'page=1&page=2',
    'limit=0',
    'limit=101',
    'limit=1.5',
    'limit=abc',
    'sort=asc',
  ])('responds 400 to the query %s', async (query) => {
    const { client, movements } = await newProduct();

    const res = await client.get(`${movements}?${query}`);

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: { message: expect.any(String) } });
  });

  it('keeps a stable order for Stock Movements of the same instant', async () => {
    const { client, receipts, movements } = await newProduct();
    // Only the clock is frozen, so every Stock Movement gets the same creation time.
    vi.useFakeTimers({ toFake: ['Date'] });
    for (const quantity of [1, 2, 3]) {
      await client.post(receipts).send({ quantity });
    }

    const pages = await Promise.all(
      [1, 2, 3].map((page) => client.get(movements).query({ page, limit: 1 })),
    );

    const items = pages.map((res) => res.body.items[0]);
    expect(new Set(items.map((item) => item.createdAt)).size).toBe(1);
    // The one recorded last comes first.
    expect(items.map((item) => item.quantity)).toEqual([3, 2, 1]);
  });

  it('shows who recorded each Stock Movement', async () => {
    const { client, user, receipts, movements } = await newProduct();
    const boris = request.agent(createApp());
    const { body: other } = await boris
      .post('/auth/register')
      .send({ email: 'boris@example.com', password: 'correct horse' });
    await client.post(receipts).send({ quantity: 1 });
    await boris.post(receipts).send({ quantity: 2 });

    const res = await client.get(movements);

    expect(res.body.items).toMatchObject([
      { quantity: 2, recordedBy: { id: other.id, email: 'boris@example.com' } },
      { quantity: 1, recordedBy: { id: user.id, email: user.email } },
    ]);
  });

  it('gives no items for a Product without Stock Movements', async () => {
    const { client, movements } = await newProduct();

    const res = await client.get(movements);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ items: [], page: 1, limit: 50, total: 0 });
  });

  it.each([2, Number.MAX_SAFE_INTEGER])(
    'gives no items for page %d, past the end',
    async (page) => {
      const { client, receipts, movements } = await newProduct();
      await client.post(receipts).send({ quantity: 1 });

      const res = await client.get(movements).query({ page });

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ items: [], page, limit: 50, total: 1 });
    },
  );

  it.each(['000000000000000000000000', 'abc', '%zz'])('responds 404 to the id %s', async (id) => {
    const { client } = await newProduct();

    const res = await client.get(`/products/${id}/movements`);

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: { message: 'Product not found' } });
  });

  it('responds 401 without an access token', async () => {
    const { movements } = await newProduct();

    const res = await request(createApp()).get(movements);

    expect(res.status).toBe(401);
  });
});
