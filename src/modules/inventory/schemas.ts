import Joi from 'joi';
import { UNITS, type Unit } from './product.model.ts';

export interface NewProduct {
  name: string;
  sku: string;
  unit: Unit;
}

const name = Joi.string().trim().max(200).required();

export const newProductSchema = Joi.object<NewProduct, true>({
  name,
  sku: Joi.string().trim().uppercase().max(64).required(),
  unit: Joi.string()
    .valid(...UNITS)
    .required(),
})
  .required()
  .label('body');

export const renameSchema = Joi.object<Pick<NewProduct, 'name'>, true>({
  name,
})
  .required()
  .label('body');

export interface NewStockMovement {
  quantity: number;
  comment?: string;
}

export const newStockMovementSchema = Joi.object<NewStockMovement, true>({
  // Strict, so that a string such as "5" is not converted.
  quantity: Joi.number().strict().integer().min(1).max(1_000_000).required(),
  comment: Joi.string().trim().max(500).empty(''),
})
  .required()
  .label('body');

export interface HistoryQuery {
  page: number;
  limit: number;
}

// Not strict, because a query has only strings.
export const historyQuerySchema = Joi.object<HistoryQuery, true>({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(50),
})
  .required()
  .label('query');
