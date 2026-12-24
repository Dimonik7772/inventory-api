import mongoose from 'mongoose';
import { HttpError } from '../../http/errors.ts';
import { User } from './user.model.ts';

export async function createUser(email: string, passwordHash: string) {
  try {
    return await User.create({ email, passwordHash });
  } catch (error) {
    // The unique index decides, so parallel requests cannot both pass.
    if (error instanceof mongoose.mongo.MongoServerError && error.code === 11000) {
      throw new HttpError(409, 'Email is already taken');
    }
    throw error;
  }
}
