import { describe, expect, it } from 'vitest';
import { createRateLimiter } from './rate-limit';

describe('createRateLimiter', () => {
  it('allows a burst and then waits for the window', () => {
    const allow = createRateLimiter(2, 1_000);
    expect(allow('ada', 0)).toBe(true);
    expect(allow('ada', 10)).toBe(true);
    expect(allow('ada', 20)).toBe(false);
    expect(allow('grace', 20)).toBe(true);
    expect(allow('ada', 1_100)).toBe(true);
  });
});
