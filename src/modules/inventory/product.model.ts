import { model, Schema } from 'mongoose';

export const UNITS = ['pcs', 'kg', 'l', 'm'] as const;

export type Unit = (typeof UNITS)[number];

const productSchema = new Schema({
  name: { type: String, required: true },
  sku: { type: String, required: true, unique: true },
  unit: { type: String, enum: UNITS, required: true },
  stock: { type: Number, required: true, default: 0 },
});

export const Product = model('Product', productSchema);
