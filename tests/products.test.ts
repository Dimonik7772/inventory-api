import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';
import { loggedInClient } from './support/auth.ts';
import { useTestDatabase } from './support/database.ts';

useTestDatabase();

const flour = { name: 'Flour', sku: 'FL-1', unit: 'kg' };

describe('POST /products', () => {
  it('creates a Product with zero Stock', async () => {
    const { client } = await loggedInClient();

    const res = await client.post('/products').send(flour);

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ id: expect.any(String), ...flour, stock: 0 });
  });

  it('trims the input and stores the SKU in upper case', async () => {
    const { client } = await loggedInClient();

    const res = await client.post('/products').send({ name: ' Flour ', sku: ' fl-1 ', unit: 'kg' });

    expect(res.body).toMatchObject({ name: 'Flour', sku: 'FL-1' });
  });

  it.each([
    ['a missing name', { sku: 'FL-1', unit: 'kg' }],
    ['a blank name', { ...flour, name: '   ' }],
    ['a long name', { ...flour, name: 'x'.repeat(201) }],
    ['a missing SKU', { name: 'Flour', unit: 'kg' }],
    ['a long SKU', { ...flour, sku: 'x'.repeat(65) }],
    ['an SKU that is not a string', { ...flour, sku: 1 }],
    ['a missing unit', { name: 'Flour', sku: 'FL-1' }],
    ['an unknown unit', { ...flour, unit: 'g' }],
    ['a Stock', { ...flour, stock: 5 }],
  ])('responds 400 to %s', async (_case, body) => {
    const { client } = await loggedInClient();

    const res = await client.post('/products').send(body);

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: { message: expect.any(String) } });
  });

  it('responds 409 to a taken SKU, however it is typed', async () => {
    const { client } = await loggedInClient();
    await client.post('/products').send(flour);

    const res = await client.post('/products').send({ ...flour, sku: ' fl-1' });

    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: { message: 'SKU is already taken' } });
  });

  it('creates one Product from parallel requests with the same SKU', async () => {
    const { client } = await loggedInClient();

    const responses = await Promise.all(
      [1, 2, 3, 4, 5].map(() => client.post('/products').send(flour)),
    );

    expect(responses.map((res) => res.status).sort()).toEqual([201, 409, 409, 409, 409]);
  });
});

describe('without a valid access token', () => {
  const id = '000000000000000000000000';

  it.each([
    ['post', '/products'],
    ['get', '/products'],
    ['get', `/products/${id}`],
    ['patch', `/products/${id}`],
  ] as const)('%s %s responds 401', async (method, path) => {
    const res = await request(createApp())[method](path);

    expect(res.status).toBe(401);
  });
});

async function createdProduct(body: object = flour) {
  const { client } = await loggedInClient();
  const { body: product } = await client.post('/products').send(body);

  return { client, product };
}

const unknownIds = ['000000000000000000000000', 'abc', 'aaaaaaaaaaaa', '%zz'];

describe('GET /products', () => {
  it('returns an empty list when there are no Products', async () => {
    const { client } = await loggedInClient();

    const res = await client.get('/products');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ items: [] });
  });

  it('returns all Products with their Stock, sorted by name in Ukrainian order', async () => {
    const { client } = await loggedInClient();
    for (const [name, sku] of [
      ['sugar', 'S-1'],
      ['Ярлик', 'T-1'],
      ['Flour', 'F-1'],
      ['Ірис', 'I-1'],
    ]) {
      await client.post('/products').send({ name, sku, unit: 'pcs' });
    }

    const res = await client.get('/products');

    expect(res.status).toBe(200);
    expect(res.body.items.map((product: { name: string }) => product.name)).toEqual([
      'Ірис',
      'Ярлик',
      'Flour',
      'sugar',
    ]);
    expect(res.body.items[2]).toEqual({
      id: expect.any(String),
      name: 'Flour',
      sku: 'F-1',
      unit: 'pcs',
      stock: 0,
    });
  });
});

describe('GET /products/:id', () => {
  it('returns one Product', async () => {
    const { client, product } = await createdProduct();

    const res = await client.get(`/products/${product.id}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual(product);
  });

  it.each(unknownIds)('responds 404 to the id %s', async (id) => {
    const { client } = await createdProduct();

    const res = await client.get(`/products/${id}`);

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: { message: 'Product not found' } });
  });
});

describe('PATCH /products/:id', () => {
  it('renames the Product', async () => {
    const { client, product } = await createdProduct();

    const res = await client.patch(`/products/${product.id}`).send({ name: ' Rye flour ' });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ...product, name: 'Rye flour' });
    expect((await client.get(`/products/${product.id}`)).body).toEqual(res.body);
  });

  it.each([
    ['no name', {}],
    ['a blank name', { name: '  ' }],
    ['a long name', { name: 'x'.repeat(201) }],
    ['an SKU', { name: 'Rye flour', sku: 'RF-1' }],
    ['a unit', { name: 'Rye flour', unit: 'pcs' }],
    ['a Stock', { name: 'Rye flour', stock: 5 }],
  ])('responds 400 to %s and changes nothing', async (_case, body) => {
    const { client, product } = await createdProduct();

    const res = await client.patch(`/products/${product.id}`).send(body);

    expect(res.status).toBe(400);
    expect((await client.get(`/products/${product.id}`)).body).toEqual(product);
  });

  it.each(unknownIds)('responds 404 to the id %s', async (id) => {
    const { client } = await createdProduct();

    const res = await client.patch(`/products/${id}`).send({ name: 'Rye flour' });

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: { message: 'Product not found' } });
  });
});
