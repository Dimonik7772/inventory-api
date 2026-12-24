import type { Schema } from 'joi';
import { HttpError } from '../../http/errors.ts';

export function validateBody<T>(schema: Schema<T>, body: unknown): T {
  const { error, value } = schema.validate(body);
  if (error) {
    throw new HttpError(400, error.message);
  }

  return value;
}
