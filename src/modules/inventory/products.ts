import mongoose from 'mongoose';
import { HttpError } from '../../http/errors.ts';
import { Product } from './product.model.ts';
import type { NewProduct } from './schemas.ts';

export async function createProduct(input: NewProduct) {
  try {
    return await Product.create(input);
  } catch (error) {
    // The unique index decides, so parallel requests cannot both pass.
    if (error instanceof mongoose.mongo.MongoServerError && error.code === 11000) {
      throw new HttpError(409, 'SKU is already taken');
    }
    throw error;
  }
}

export async function listProducts() {
  // Ukrainian order: Cyrillic names before Latin ones, letter case ignored.
  return Product.find().collation({ locale: 'uk' }).sort({ name: 1, _id: 1 });
}

/** The Product with this id, or a 404. */
export async function getProduct(id: string) {
  return orNotFound(mongoose.isObjectIdOrHexString(id) ? await Product.findById(id) : null);
}

/** Renames the Product with this id, or a 404. */
export async function renameProduct(id: string, name: string) {
  return orNotFound(
    mongoose.isObjectIdOrHexString(id)
      ? await Product.findByIdAndUpdate(id, { name }, { returnDocument: 'after' })
      : null,
  );
}

export function orNotFound<P>(product: P): NonNullable<P> {
  if (!product) {
    throw new HttpError(404, 'Product not found');
  }

  return product;
}
