import type { Types } from 'mongoose';
import type { toUserResponse } from '../auth/user-response.ts';
import type { MovementType } from './stock-movement.model.ts';

interface StockMovementFields {
  _id: Types.ObjectId;
  type: MovementType;
  quantity: number;
  comment?: string | null;
  createdAt: Date;
}

/** The only shape in which a Stock Movement leaves the API. */
export function toStockMovementResponse(
  { _id, type, quantity, comment, createdAt }: StockMovementFields,
  recordedBy: ReturnType<typeof toUserResponse>,
) {
  return {
    id: _id.toString(),
    type,
    quantity,
    ...(comment && { comment }),
    createdAt: createdAt.toISOString(),
    recordedBy,
  };
}
