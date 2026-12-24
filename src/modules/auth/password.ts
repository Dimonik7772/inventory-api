import { argon2, randomBytes, timingSafeEqual, type Argon2Parameters } from 'node:crypto';
import { promisify } from 'node:util';

const deriveKey = promisify(argon2);

// The OWASP minimum for argon2id. `memory` is in KiB.
const cost = { memory: 19456, passes: 2, parallelism: 1 } satisfies Partial<Argon2Parameters>;

/** Returns `argon2id$memory$passes$parallelism$salt$hash`, so the cost can change later. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await deriveKey('argon2id', {
    ...cost,
    message: password,
    nonce: salt,
    tagLength: 32,
  });

  return [
    'argon2id',
    cost.memory,
    cost.passes,
    cost.parallelism,
    salt.toString('base64'),
    hash.toString('base64'),
  ].join('$');
}

/**
 * Compares in constant time. Without a stored hash it still derives a key, so the response
 * time does not show whether the User exists.
 */
export async function verifyPassword(password: string, passwordHash?: string): Promise<boolean> {
  if (!passwordHash) {
    await hashPassword(password);
    return false;
  }

  const [, memory, passes, parallelism, salt, hash] = passwordHash.split('$');
  const expected = Buffer.from(hash, 'base64');
  const actual = await deriveKey('argon2id', {
    memory: Number(memory),
    passes: Number(passes),
    parallelism: Number(parallelism),
    message: password,
    nonce: Buffer.from(salt, 'base64'),
    tagLength: expected.length,
  });

  return timingSafeEqual(actual, expected);
}
