import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { connectDatabase } from '../../src/db/database.ts';

/** Gives the current test file its own in-memory database, emptied after each test. */
export function useTestDatabase(): void {
  let mongo: MongoMemoryReplSet;

  beforeAll(async () => {
    // A replica set, because transactions need one.
    mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    await connectDatabase(mongo.getUri());
  });

  afterEach(async () => {
    const collections = Object.values(mongoose.connection.collections);
    await Promise.all(collections.map((collection) => collection.deleteMany({})));
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await mongo?.stop();
  });
}
