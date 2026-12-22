import { z } from 'zod';

/**
 * Standard v2 API error payload: `{ error: { code, message, requestId, details? } }`.
 */
export const apiErrorDetailSchema = z.object({
  code: z.string().min(1),
  message: z.string().min(1),
  requestId: z.string().optional(),
  details: z.unknown().optional(),
});

export const apiErrorSchema = z.object({
  error: apiErrorDetailSchema,
});

export type ApiErrorDetail = z.infer<typeof apiErrorDetailSchema>;
export type ApiError = z.infer<typeof apiErrorSchema>;
