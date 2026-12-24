import { Router, type ErrorRequestHandler } from 'express';
import { HttpError } from '../../http/errors.ts';
import { validateBody } from '../../http/validate.ts';
import { requireSession } from '../auth/require-session.ts';
import { toProductResponse } from './product-response.ts';
import { createProduct, getProduct, listProducts, renameProduct } from './products.ts';
import { newProductSchema, newStockMovementSchema, renameSchema } from './schemas.ts';
import { toStockMovementResponse } from './stock-movement-response.ts';
import { recordReceipt } from './stock-movements.ts';

export const productsRouter = Router();

productsRouter.use(requireSession);

productsRouter.post('/', async (req, res) => {
  const product = await createProduct(validateBody(newProductSchema, req.body));

  res.status(201).json(toProductResponse(product));
});

productsRouter.get('/', async (_req, res) => {
  const products = await listProducts();

  res.json({ items: products.map(toProductResponse) });
});

productsRouter.get('/:id', async (req, res) => {
  res.json(toProductResponse(await getProduct(req.params.id)));
});

productsRouter.patch('/:id', async (req, res) => {
  const { name } = validateBody(renameSchema, req.body);

  res.json(toProductResponse(await renameProduct(req.params.id, name)));
});

productsRouter.post('/:id/receipts', async (req, res) => {
  const input = validateBody(newStockMovementSchema, req.body);
  const user = res.locals.user;
  const { movement, stock } = await recordReceipt(req.params.id, user.id, input);

  res.status(201).json({ movement: toStockMovementResponse(movement, user), stock });
});

// Express fails to decode an id such as `%zz` before a handler runs.
productsRouter.use(((err, _req, _res, next) => {
  next(err instanceof URIError ? new HttpError(404, 'Product not found') : err);
}) satisfies ErrorRequestHandler);
