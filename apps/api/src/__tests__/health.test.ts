import { describe, expect, it } from 'vitest';
import {
  apiErrorSchema,
  healthResponseSchema,
  readyResponseSchema,
  systemStatusResponseSchema,
} from '@relay/shared';
import { buildApp } from '../app.js';
import { parseEnv } from '../config/env.js';
import type { ReadinessProbes } from '../lib/probes.js';

function createMockProbes(
  overrides?: Partial<{ pgOk: boolean; redisOk: boolean; storageOk: boolean }>,
): ReadinessProbes {
  const pgOk = overrides?.pgOk ?? true;
  const redisOk = overrides?.redisOk ?? true;
  const storageOk = overrides?.storageOk ?? true;

  return {
    async checkPostgres() {
      return pgOk
        ? { status: 'ok', latencyMs: 2, required: true }
        : { status: 'down', latencyMs: 5, required: true, error: 'Connection refused' };
    },
    async checkRedis() {
      return redisOk
        ? { status: 'ok', latencyMs: 1, required: false }
        : { status: 'down', latencyMs: 4, required: false, error: 'Redis unreachable' };
    },
    async checkStorage() {
      return storageOk
        ? { status: 'ok', latencyMs: 3, required: false }
        : { status: 'down', latencyMs: 6, required: false, error: 'R2 unreachable' };
    },
    async close() {},
  };
}

describe('relay-api v1 health, readiness, headers & env', () => {
  it('returns 200 ok on GET /v1/health with X-Relay-Instance and X-Request-Id', async () => {
    const { app } = await buildApp({
      corsOrigin: 'http://localhost:5173',
      instanceLabel: 'node-a/api-1',
      logLevel: 'fatal',
      probes: createMockProbes(),
    });

    const response = await app.inject({
      method: 'GET',
      url: '/v1/health',
      headers: { 'x-request-id': 'req-test-123' },
    });

    expect(response.statusCode).toBe(200);
    expect(response.headers['x-relay-instance']).toBe('node-a/api-1');
    expect(response.headers['x-request-id']).toBe('req-test-123');

    const body = healthResponseSchema.parse(response.json());
    expect(body.status).toBe('ok');
    expect(body.instance).toBe('node-a/api-1');

    await app.close();
  });

  it('returns 200 degraded on GET /v1/ready when Redis and Storage are down but Postgres is ok', async () => {
    const { app } = await buildApp({
      corsOrigin: 'http://localhost:5173',
      instanceLabel: 'node-a/api-1',
      logLevel: 'fatal',
      probes: createMockProbes({ pgOk: true, redisOk: false, storageOk: false }),
    });

    const response = await app.inject({ method: 'GET', url: '/v1/ready' });
    expect(response.statusCode).toBe(200);
    const body = readyResponseSchema.parse(response.json());
    expect(body.status).toBe('degraded');
    expect(body.checks.postgres.status).toBe('ok');
    expect(body.checks.redis.status).toBe('down');
    expect(body.checks.storage.status).toBe('down');

    await app.close();
  });

  it('returns 503 unhealthy on GET /v1/ready when Postgres is down', async () => {
    const { app } = await buildApp({
      corsOrigin: 'http://localhost:5173',
      logLevel: 'fatal',
      probes: createMockProbes({ pgOk: false, redisOk: true, storageOk: true }),
    });

    const response = await app.inject({ method: 'GET', url: '/v1/ready' });
    expect(response.statusCode).toBe(503);
    const body = readyResponseSchema.parse(response.json());
    expect(body.status).toBe('unhealthy');

    await app.close();
  });

  it('flips GET /v1/ready to 503 immediately during graceful shutdown', async () => {
    const { app, shutdown } = await buildApp({
      corsOrigin: 'http://localhost:5173',
      shutdownDrainMs: 150,
      logLevel: 'fatal',
      probes: createMockProbes(),
    });

    const shutdownPromise = shutdown.initiateShutdown('SIGTERM');
    const response = await app.inject({ method: 'GET', url: '/v1/ready' });
    expect(response.statusCode).toBe(503);
    expect(readyResponseSchema.parse(response.json()).status).toBe('unhealthy');

    await shutdownPromise;
  });

  it('returns system status on GET /v1/status and v2 error envelope on 404', async () => {
    const { app } = await buildApp({
      corsOrigin: 'http://localhost:5173',
      envName: 'uat',
      releaseSha: 'sha-abc123',
      logLevel: 'fatal',
      probes: createMockProbes(),
    });

    const statusRes = await app.inject({ method: 'GET', url: '/v1/status' });
    expect(statusRes.statusCode).toBe(200);
    const statusBody = systemStatusResponseSchema.parse(statusRes.json());
    expect(statusBody.release).toBe('sha-abc123');
    expect(statusBody.env).toBe('uat');

    const notFoundRes = await app.inject({ method: 'GET', url: '/v1/missing' });
    expect(notFoundRes.statusCode).toBe(404);
    const errBody = apiErrorSchema.parse(notFoundRes.json());
    expect(errBody.error.code).toBe('NOT_FOUND');

    await app.close();
  });

  it('throws a clear error when required env vars are missing', () => {
    expect(() => parseEnv({})).toThrow('Invalid API environment configuration');
  });
});
