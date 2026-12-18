import { describe, expect, it } from 'vitest';
import { fileStatusSchema, healthResponseSchema } from '../index.js';

describe('@relay/shared schemas', () => {
  it('validates fileStatusSchema values', () => {
    expect(fileStatusSchema.parse('queued')).toBe('queued');
    expect(() => fileStatusSchema.parse('unknown')).toThrow();
  });

  it('validates healthResponseSchema payload', () => {
    const payload = {
      status: 'ok',
      service: 'relay-api',
      timestamp: new Date().toISOString(),
    };
    expect(healthResponseSchema.parse(payload)).toEqual(payload);
  });
});
