import { model, Schema } from 'mongoose';

export const MOVEMENT_TYPES = ['receipt', 'write-off'] as const;

export type MovementType = (typeof MOVEMENT_TYPES)[number];

const stockMovementSchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    type: { type: String, enum: MOVEMENT_TYPES, required: true },
    quantity: { type: Number, required: true },
    comment: { type: String },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

// The history of one Product, newest first. The id orders Movements of the same instant.
stockMovementSchema.index({ productId: 1, createdAt: -1, _id: -1 });

export const StockMovement = model('StockMovement', stockMovementSchema);
