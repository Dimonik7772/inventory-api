import mongoose from 'mongoose';
import { Product } from './product.model.ts';
import { orNotFound } from './products.ts';
import type { NewStockMovement } from './schemas.ts';
import { StockMovement } from './stock-movement.model.ts';

/**
 * Records a Receipt for the Product with this id, or a 404.
 * The Stock and the Stock Movement change together or not at all (ADR 0002).
 */
export async function recordReceipt(productId: string, userId: string, input: NewStockMovement) {
  return mongoose.connection.transaction(async (session) => {
    const product = orNotFound(
      mongoose.isObjectIdOrHexString(productId)
        ? await Product.findByIdAndUpdate(
            productId,
            { $inc: { stock: input.quantity } },
            { returnDocument: 'after', session },
          )
        : null,
    );
    const [movement] = await StockMovement.create(
      [{ ...input, productId: product._id, type: 'receipt', userId }],
      { session },
    );

    return { movement, stock: product.stock };
  });
}
