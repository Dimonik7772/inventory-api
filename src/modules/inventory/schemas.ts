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
