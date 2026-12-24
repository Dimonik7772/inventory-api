import mongoose from 'mongoose';
import { HttpError } from '../../http/errors.ts';
import { verifyPassword } from './password.ts';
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

/** The same 401 for an unknown email and a wrong password. */
export async function findUserByCredentials(email: string, password: string) {
  const user = await User.findOne({ email });
  const matches = await verifyPassword(password, user?.passwordHash);
  if (!user || !matches) {
    throw new HttpError(401, 'Wrong email or password');
  }

  return user;
}
