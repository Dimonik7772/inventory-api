import { model, Schema } from 'mongoose';

const sessionSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  accessTokenHash: { type: String, required: true, index: true },
  refreshTokenHash: { type: String, required: true, index: true },
  // Set by a refresh, so that a logout or a new login sent with the replaced token still works.
  previousRefreshTokenHash: { type: String, index: true },
  accessExpiresAt: { type: Date, required: true },
  // The TTL index removes expired Sessions late, so requests check the expiry themselves.
  expiresAt: { type: Date, required: true, expires: 0 },
});

export const Session = model('Session', sessionSchema);
