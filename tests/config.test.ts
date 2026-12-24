import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config/config.ts';

const MONGODB_URI = 'mongodb://localhost/test';

describe('loadConfig', () => {
  it('uses port 3000 when PORT is empty or not set', () => {
    expect(loadConfig({ MONGODB_URI }).port).toBe(3000);
    expect(loadConfig({ MONGODB_URI, PORT: '' }).port).toBe(3000);
  });

  it('requires MONGODB_URI', () => {
    expect(() => loadConfig({})).toThrow('MONGODB_URI is required');
  });

  it('rejects an invalid PORT', () => {
    expect(() => loadConfig({ MONGODB_URI, PORT: 'abc' })).toThrow('PORT');
  });
});
