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
 * Standard health check payload returned by API and worker services.
 */
export const healthResponseSchema = z.object({
  status: z.enum(['ok', 'degraded']),
  service: z.string(),
  timestamp: z.string().datetime(),
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;

export * from './errors.js';
export * from './ids.js';
