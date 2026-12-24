import { z } from 'zod';

/**
 * Canonical API version prefix across all Relay v2 endpoints.
 */
export const API_PREFIX = '/v1' as const;

/**
 * Lifecycle status of a file record (separate from async processing_status).
 */
export const fileStatusSchema = z.enum(['pending', 'uploaded', 'ready', 'failed']);

export type FileStatus = z.infer<typeof fileStatusSchema>;

/**
 * Asynchronous media/document processing status on stored blobs.
 */
export const processingStatusSchema = z.enum([
  'none',
  'queued',
  'processing',
  'completed',
  'failed',
]);

export type ProcessingStatus = z.infer<typeof processingStatusSchema>;

/**
 * Liveness response returned by GET /v1/health.
 */
export const healthResponseSchema = z.object({
  status: z.enum(['ok', 'degraded']),
  service: z.string(),
  instance: z.string(),
  timestamp: z.string().datetime(),
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;

export const dependencyCheckSchema = z.object({
  status: z.enum(['ok', 'down']),
  latencyMs: z.number().nonnegative(),
  required: z.boolean(),
  error: z.string().optional(),
});

export type DependencyCheck = z.infer<typeof dependencyCheckSchema>;

/**
 * Readiness response returned by GET /v1/ready.
 * Postgres primary is hard-required (503 on failure); Redis and storage degrade cleanly (200).
 */
export const readyResponseSchema = z.object({
  status: z.enum(['ok', 'degraded', 'unhealthy']),
  service: z.string(),
  instance: z.string(),
  timestamp: z.string().datetime(),
  checks: z.object({
    postgres: dependencyCheckSchema,
    redis: dependencyCheckSchema,
    storage: dependencyCheckSchema,
  }),
});

export type ReadyResponse = z.infer<typeof readyResponseSchema>;

/**
 * Detailed diagnostic status returned by GET /v1/status.
 */
export const systemStatusResponseSchema = readyResponseSchema.extend({
  uptimeSec: z.number().nonnegative(),
  release: z.string(),
  env: z.enum(['local', 'uat', 'prod']),
  memoryMb: z.object({
    rss: z.number().nonnegative(),
    heapUsed: z.number().nonnegative(),
    heapTotal: z.number().nonnegative(),
  }),
});

export type SystemStatusResponse = z.infer<typeof systemStatusResponseSchema>;

export * from './errors.js';
export * from './ids.js';
