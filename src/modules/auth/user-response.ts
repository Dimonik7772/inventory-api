import type { Types } from 'mongoose';

/** The only shape in which a User leaves the API. */
export function toUserResponse(user: { _id: Types.ObjectId; email: string }) {
  return { id: user._id.toString(), email: user.email };
}
