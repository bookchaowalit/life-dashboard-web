import { describe, expect, it } from 'vitest';

import { isolatedEnv } from '../e2e/test-env.mjs';
import { BACKENDS } from '../lib/backends';
import { CELLS } from '../lib/cells/core';

const env = isolatedEnv as Record<string, string>;

describe('the browser tests cannot reach a real service', () => {
  it('blanks the address and token of every cell the server reads', () => {
    for (const cell of Object.values(CELLS)) {
      expect(env[cell.urlEnv], cell.urlEnv).toBe('');
      expect(env[cell.tokenEnv], cell.tokenEnv).toBe('');
    }
  });

  it('points every proxied backend at this machine', () => {
    for (const backend of Object.values(BACKENDS)) {
      expect(env[backend.originEnv], backend.originEnv).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/);
    }
  });
});
