import mongoose, { type Types } from 'mongoose';
import { HttpError } from '../../http/errors.ts';
import { User } from '../auth/user.model.ts';
import { Product } from './product.model.ts';
import { getProduct, orNotFound } from './products.ts';
import type { NewStockMovement } from './schemas.ts';
import { StockMovement, type MovementType } from './stock-movement.model.ts';

/**
 * Records a Receipt for the Product with this id, or a 404.
 * The Stock and the Stock Movement change together or not at all (ADR 0002).
 */
export function recordReceipt(productId: string, userId: string, input: NewStockMovement) {
  return recordMovement('receipt', productId, userId, input);
}

/** Records a Write-off like a Receipt, or a 409 when the quantity is above the Stock. */
export function recordWriteOff(productId: string, userId: string, input: NewStockMovement) {
  return recordMovement('write-off', productId, userId, input);
}

/** One page of the Stock Movements of the Product with this id, newest first, or a 404. */
export async function listMovements(productId: string, page: number, limit: number) {
  const { _id } = await getProduct(productId);
  const [movements, total] = await Promise.all([
    StockMovement.find({ productId: _id })
      // The id orders Stock Movements of the same instant.
      .sort({ createdAt: -1, _id: -1 })
      // A very large page must not turn into a number that the database rejects.
      .skip(Math.min((page - 1) * limit, Number.MAX_SAFE_INTEGER))
      .limit(limit)
      .populate<{ userId: { _id: Types.ObjectId; email: string } }>({
        path: 'userId',
        select: 'email',
        model: User,
      }),
    StockMovement.countDocuments({ productId: _id }),
  ]);

  return { movements, total };
}

async function recordMovement(
  type: MovementType,
  productId: string,
  userId: string,
  input: NewStockMovement,
) {
  const change = type === 'receipt' ? input.quantity : -input.quantity;

  return mongoose.connection.transaction(async (session) => {
    // Only a Stock that is large enough can be lowered, and by the same operation (ADR 0002).
    const enough = change < 0 ? { stock: { $gte: -change } } : {};
    const isId = mongoose.isObjectIdOrHexString(productId);
    const product = isId
      ? await Product.findOneAndUpdate(
          { _id: productId, ...enough },
          { $inc: { stock: change } },
          { returnDocument: 'after', session },
        )
      : null;
    if (!product) {
      // Either there is no such Product, or its Stock is too small.
      const { stock } = orNotFound(
        isId ? await Product.findById(productId).session(session) : null,
      );
      throw new HttpError(409, `Not enough Stock: the current Stock is ${stock}`);
    }
    const [movement] = await StockMovement.create(
      [{ ...input, productId: product._id, type, userId }],
      { session },
    );

    return { movement, stock: product.stock };
  });
}
