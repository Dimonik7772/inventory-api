import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';
import { loggedInClient } from './support/auth.ts';
import { useTestDatabase } from './support/database.ts';

useTestDatabase();

async function createdProduct() {
  const { client, user } = await loggedInClient();
  const { body: product } = await client
    .post('/products')
    .send({ name: 'Flour', sku: 'FL-1', unit: 'kg' });

  return { client, user, product, receipts: `/products/${product.id}/receipts` };
}

describe('POST /products/:id/receipts', () => {
  it('records a Receipt and grows the Stock', async () => {
    const { client, user, product, receipts } = await createdProduct();
    const before = Date.now();

    const res = await client.post(receipts).send({ quantity: 5, comment: ' First delivery ' });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      movement: {
        id: expect.any(String),
        type: 'receipt',
        quantity: 5,
        comment: 'First delivery',
        createdAt: expect.any(String),
        recordedBy: { id: user.id, email: user.email },
      },
      stock: 5,
    });
    const createdAt = Date.parse(res.body.movement.createdAt);
    expect(createdAt).toBeGreaterThanOrEqual(before);
    expect(createdAt).toBeLessThanOrEqual(Date.now());
    expect((await client.get(`/products/${product.id}`)).body).toEqual({ ...product, stock: 5 });
  });

  it('adds every Receipt to the Stock', async () => {
    const { client, receipts } = await createdProduct();
    await client.post(receipts).send({ quantity: 1 });

    const res = await client.post(receipts).send({ quantity: 1_000_000 });

    expect(res.body.stock).toBe(1_000_001);
  });

  it('loses no quantity to parallel Receipts', async () => {
    const { client, product, receipts } = await createdProduct();

    const responses = await Promise.all(
      [1, 2, 3, 4, 5].map((quantity) => client.post(receipts).send({ quantity })),
    );

    expect(responses.map((res) => res.status)).toEqual([201, 201, 201, 201, 201]);
    expect((await client.get(`/products/${product.id}`)).body.stock).toBe(15);
  });

  it.each([
    ['no comment', {}],
    ['an empty comment', { comment: '' }],
    ['a blank comment', { comment: '   ' }],
  ])('leaves the comment out for %s', async (_case, extra) => {
    const { client, receipts } = await createdProduct();

    const res = await client.post(receipts).send({ quantity: 1, ...extra });

    expect(res.status).toBe(201);
    expect(res.body.movement).not.toHaveProperty('comment');
  });

  it('accepts a comment of 500 characters', async () => {
    const { client, receipts } = await createdProduct();

    const res = await client.post(receipts).send({ quantity: 1, comment: 'x'.repeat(500) });

    expect(res.status).toBe(201);
  });

  it.each([
    ['no body', undefined],
    ['no quantity', {}],
    ['a zero quantity', { quantity: 0 }],
    ['a negative quantity', { quantity: -1 }],
    ['a fractional quantity', { quantity: 1.5 }],
    ['a quantity that is too large', { quantity: 1_000_001 }],
    ['a quantity that is a string', { quantity: '5' }],
    ['a null quantity', { quantity: null }],
    ['a long comment', { quantity: 1, comment: 'x'.repeat(501) }],
    ['a comment that is not a string', { quantity: 1, comment: 7 }],
    ['a type', { quantity: 1, type: 'write-off' }],
    ['a time', { quantity: 1, createdAt: '2020-01-01T00:00:00.000Z' }],
    ['an author', { quantity: 1, recordedBy: { id: '000000000000000000000000' } }],
    ['a user id', { quantity: 1, userId: '000000000000000000000000' }],
  ])('responds 400 to %s and records nothing', async (_case, body) => {
    const { client, product, receipts } = await createdProduct();

    const res = await client.post(receipts).send(body);

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: { message: expect.any(String) } });
    expect((await client.get(`/products/${product.id}`)).body.stock).toBe(0);
  });

  it.each(['000000000000000000000000', 'abc', 'aaaaaaaaaaaa', '%zz'])(
    'responds 404 to the id %s',
    async (id) => {
      const { client, product } = await createdProduct();

      const res = await client.post(`/products/${id}/receipts`).send({ quantity: 1 });

      expect(res.status).toBe(404);
      expect(res.body).toEqual({ error: { message: 'Product not found' } });
      expect((await client.get(`/products/${product.id}`)).body.stock).toBe(0);
    },
  );

  it('responds 401 without an access token and records nothing', async () => {
    const { client, product, receipts } = await createdProduct();

    const res = await request(createApp()).post(receipts).send({ quantity: 1 });

    expect(res.status).toBe(401);
    expect((await client.get(`/products/${product.id}`)).body.stock).toBe(0);
  });
});
