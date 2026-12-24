import { Router, type ErrorRequestHandler, type RequestHandler } from 'express';
import { HttpError } from '../../http/errors.ts';
import { validateBody, validateQuery } from '../../http/validate.ts';
import { requireSession } from '../auth/require-session.ts';
import { toUserResponse } from '../auth/user-response.ts';
import { toProductResponse } from './product-response.ts';
import { createProduct, getProduct, listProducts, renameProduct } from './products.ts';
import {
  historyQuerySchema,
  newProductSchema,
  newStockMovementSchema,
  renameSchema,
} from './schemas.ts';
import { toStockMovementResponse } from './stock-movement-response.ts';
import { listMovements, recordReceipt, recordWriteOff } from './stock-movements.ts';

export const productsRouter = Router();

/** Records a Stock Movement by the logged-in User and responds with it and the new Stock. */
function postStockMovement(record: typeof recordReceipt): RequestHandler<{ id: string }> {
  return async (req, res) => {
    const input = validateBody(newStockMovementSchema, req.body);
    const user = res.locals.user;
    const { movement, stock } = await record(req.params.id, user.id, input);

    res.status(201).json({ movement: toStockMovementResponse(movement, user), stock });
  };
}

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

productsRouter.get('/:id/movements', async (req, res) => {
  const { page, limit } = validateQuery(historyQuerySchema, req.query);
  const { movements, total } = await listMovements(req.params.id, page, limit);
  const items = movements.map((movement) =>
    toStockMovementResponse(movement, toUserResponse(movement.userId)),
  );

  res.json({ items, page, limit, total });
});

productsRouter.post('/:id/receipts', postStockMovement(recordReceipt));

productsRouter.post('/:id/write-offs', postStockMovement(recordWriteOff));

// Express fails to decode an id such as `%zz` before a handler runs.
productsRouter.use(((err, _req, _res, next) => {
  next(err instanceof URIError ? new HttpError(404, 'Product not found') : err);
}) satisfies ErrorRequestHandler);
