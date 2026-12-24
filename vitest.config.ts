import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    // The first run downloads a MongoDB binary.
    hookTimeout: 300_000,
  },
});
