import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';
import { StockMovement } from '../src/modules/inventory/stock-movement.model.ts';
import { loggedInClient } from './support/auth.ts';
import { useTestDatabase } from './support/database.ts';

useTestDatabase();

async function stockedProduct(stock: number) {
  const { client, user } = await loggedInClient();
  const { body: created } = await client
    .post('/products')
    .send({ name: 'Flour', sku: 'FL-1', unit: 'kg' });
  await client.post(`/products/${created.id}/receipts`).send({ quantity: stock });

  return {
    client,
    user,
    product: { ...created, stock },
    writeOffs: `/products/${created.id}/write-offs`,
  };
}

describe('POST /products/:id/write-offs', () => {
  it('records a Write-off and shrinks the Stock', async () => {
    const { client, user, product, writeOffs } = await stockedProduct(5);

    const res = await client.post(writeOffs).send({ quantity: 2, comment: ' Damaged ' });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      movement: {
        id: expect.any(String),
        type: 'write-off',
        quantity: 2,
        comment: 'Damaged',
        createdAt: expect.any(String),
        recordedBy: { id: user.id, email: user.email },
      },
      stock: 3,
    });
    expect((await client.get(`/products/${product.id}`)).body).toEqual({ ...product, stock: 3 });
  });

  it('allows writing off the whole Stock', async () => {
    const { client, product, writeOffs } = await stockedProduct(5);

    const res = await client.post(writeOffs).send({ quantity: 5 });

    expect(res.status).toBe(201);
    expect(res.body.stock).toBe(0);
    expect((await client.get(`/products/${product.id}`)).body.stock).toBe(0);
  });

  it('responds 409 with the Stock to a quantity above it and records nothing', async () => {
    const { client, product, writeOffs } = await stockedProduct(5);

    const res = await client.post(writeOffs).send({ quantity: 6 });

    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: { message: 'Not enough Stock: the current Stock is 5' } });
    expect((await client.get(`/products/${product.id}`)).body.stock).toBe(5);
    // There is no history endpoint yet, so the model is the only way to see the Movements.
    expect(await StockMovement.countDocuments({ type: 'write-off' })).toBe(0);
  });

  it('keeps the Stock true under parallel Write-offs that together exceed it', async () => {
    const { client, product, writeOffs } = await stockedProduct(10);

    const responses = await Promise.all(
      Array.from({ length: 5 }, () => client.post(writeOffs).send({ quantity: 3 })),
    );

    // Three of the five fit into a Stock of 10.
    expect(responses.map((res) => res.status).sort()).toEqual([201, 201, 201, 409, 409]);
    expect((await client.get(`/products/${product.id}`)).body.stock).toBe(1);
    expect(await StockMovement.countDocuments({ type: 'write-off' })).toBe(3);
  });

  it.each([
    ['no quantity', {}],
    ['a zero quantity', { quantity: 0 }],
    ['a fractional quantity', { quantity: 1.5 }],
    ['a quantity that is a string', { quantity: '5' }],
    ['a long comment', { quantity: 1, comment: 'x'.repeat(501) }],
    ['a type', { quantity: 1, type: 'receipt' }],
  ])('responds 400 to %s and records nothing', async (_case, body) => {
    const { client, product, writeOffs } = await stockedProduct(5);

    const res = await client.post(writeOffs).send(body);

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: { message: expect.any(String) } });
    expect((await client.get(`/products/${product.id}`)).body.stock).toBe(5);
    expect(await StockMovement.countDocuments({ type: 'write-off' })).toBe(0);
  });

  it.each(['000000000000000000000000', 'abc', '%zz'])('responds 404 to the id %s', async (id) => {
    const { client } = await stockedProduct(5);

    const res = await client.post(`/products/${id}/write-offs`).send({ quantity: 1 });

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: { message: 'Product not found' } });
  });

  it('responds 401 without an access token and records nothing', async () => {
    const { client, product, writeOffs } = await stockedProduct(5);

    const res = await request(createApp()).post(writeOffs).send({ quantity: 1 });

    expect(res.status).toBe(401);
    expect((await client.get(`/products/${product.id}`)).body.stock).toBe(5);
  });
});
