import { z } from 'zod';

/**
 * Lifecycle status of an uploaded file in Relay.
 */
export const fileStatusSchema = z.enum([
  'pending',
  'uploaded',
  'queued',
  'processing',
  'completed',
  'failed',
]);

export type FileStatus = z.infer<typeof fileStatusSchema>;

/**
 * Standard health check payload returned by API and worker services.
 */
export const healthResponseSchema = z.object({
  status: z.enum(['ok', 'degraded']),
  service: z.string(),
  timestamp: z.string().datetime(),
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;

/**
 * Standard API error response format.
 */
export const apiErrorSchema = z.object({
  error: z.string(),
  message: z.string(),
  requestId: z.string().optional(),
});

export type ApiError = z.infer<typeof apiErrorSchema>;
