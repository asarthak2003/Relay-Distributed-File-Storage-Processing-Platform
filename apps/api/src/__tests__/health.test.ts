import { describe, expect, it } from 'vitest';
import { healthResponseSchema } from '@relay/shared';
import { buildApp } from '../app.js';
import { parseEnv } from '../config/env.js';

describe('relay-api health & env', () => {
  it('returns 200 ok on GET /health', async () => {
    const app = await buildApp({ corsOrigin: 'http://localhost:5173', logLevel: 'fatal' });
    const response = await app.inject({ method: 'GET', url: '/health' });

    expect(response.statusCode).toBe(200);
    const body = healthResponseSchema.parse(response.json());
    expect(body.status).toBe('ok');
    expect(body.service).toBe('relay-api');

    await app.close();
  });

  it('throws a clear error when required env vars are missing', () => {
    expect(() => parseEnv({})).toThrow('Invalid API environment configuration');
  });
});
