import { describe, expect, it } from 'vitest';
import {
  API_PREFIX,
  apiErrorSchema,
  fileStatusSchema,
  healthResponseSchema,
  logicalShardHex,
  logicalShardOf,
  processingStatusSchema,
  readyResponseSchema,
} from '../index.js';
import { apiEnvSchema, parseConfig, workerEnvSchema } from '../config/index.js';

describe('@relay/shared v2 schemas & config', () => {
  it('exposes /v1 API prefix', () => {
    expect(API_PREFIX).toBe('/v1');
  });

  it('validates v2 fileStatusSchema and processingStatusSchema separately', () => {
    expect(fileStatusSchema.parse('ready')).toBe('ready');
    expect(() => fileStatusSchema.parse('queued')).toThrow();

    expect(processingStatusSchema.parse('queued')).toBe('queued');
    expect(processingStatusSchema.parse('completed')).toBe('completed');
    expect(() => processingStatusSchema.parse('unknown')).toThrow();
  });

  it('validates v2 nested apiErrorSchema shape', () => {
    const payload = {
      error: {
        code: 'UNAUTHORIZED',
        message: 'Missing bearer token',
        requestId: 'req-123',
      },
    };
    expect(apiErrorSchema.parse(payload)).toEqual(payload);
  });

  it('validates healthResponseSchema and readyResponseSchema payloads', () => {
    const now = new Date().toISOString();
    const health = {
      status: 'ok',
      service: 'relay-api',
      instance: 'local/api-1',
      timestamp: now,
    };
    expect(healthResponseSchema.parse(health)).toEqual(health);

    const ready = {
      status: 'degraded',
      service: 'relay-api',
      instance: 'local/api-1',
      timestamp: now,
      checks: {
        postgres: { status: 'ok', latencyMs: 3, required: true },
        redis: { status: 'down', latencyMs: 12, required: false, error: 'ECONNREFUSED' },
        storage: { status: 'ok', latencyMs: 5, required: false },
      },
    };
    expect(readyResponseSchema.parse(ready)).toEqual(ready);
  });

  it('parses shard hex helpers cleanly', () => {
    expect(logicalShardHex(5)).toBe('005');
    expect(logicalShardOf('01941234-5678-7005-8000-000000000001')).toBe(5);
  });

  it('validates apiEnvSchema & workerEnvSchema with DATABASE_CLUSTERS and JWKS URL', () => {
    const baseEnv = {
      APP_ENV: 'local',
      DATABASE_CLUSTERS: '{"pg-a":{"primary":"postgresql://relay:pass@127.0.0.1:5433/relay"}}',
      REDIS_URL: 'redis://127.0.0.1:6379',
      R2_ACCOUNT_ID: 'local-minio',
      R2_ENDPOINT: 'http://127.0.0.1:9000',
      R2_ACCESS_KEY_ID: 'minioadmin',
      R2_SECRET_ACCESS_KEY: 'minioadmin',
      R2_BUCKET_NAME: 'relay-bucket',
      SUPABASE_URL: 'https://example.supabase.co',
      SUPABASE_JWKS_URL: 'https://example.supabase.co/auth/v1/.well-known/jwks.json',
    };

    const apiEnv = parseConfig(apiEnvSchema, baseEnv, 'api');
    expect(apiEnv.DATABASE_CLUSTERS['pg-a']?.primary).toContain('5433/relay');
    expect(apiEnv.SHUTDOWN_DRAIN_MS).toBe(10_000);
    expect(apiEnv.SUPABASE_SERVICE_ROLE_KEY).toBeUndefined();

    const workerEnv = parseConfig(workerEnvSchema, baseEnv, 'worker');
    expect(workerEnv.WORKER_CONCURRENCY).toBe(2);
    expect(workerEnv.WORKER_HEALTH_PORT).toBe(4001);
  });
});
