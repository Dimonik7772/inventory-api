import type { Types } from 'mongoose';
import type { Unit } from './product.model.ts';

interface ProductFields {
  _id: Types.ObjectId;
  name: string;
  sku: string;
  unit: Unit;
  stock: number;
}

/** The only shape in which a Product leaves the API. */
export function toProductResponse({ _id, name, sku, unit, stock }: ProductFields) {
  return { id: _id.toString(), name, sku, unit, stock };
}
