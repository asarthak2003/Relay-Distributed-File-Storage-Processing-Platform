import type { FastifyInstance } from 'fastify';
import { ZodError } from 'zod';
import type { ApiError } from '@relay/shared';

export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

/**
 * Standard v2 error envelope `{ error: { code, message, requestId, details? } }`.
 */
export function registerErrorHandler(app: FastifyInstance): void {
  app.setNotFoundHandler(async (request, reply) => {
    const body: ApiError = {
      error: {
        code: 'NOT_FOUND',
        message: `Route ${request.method} ${request.url} not found`,
        requestId: request.id,
      },
    };
    return reply.status(404).send(body);
  });

  app.setErrorHandler(async (err, request, reply) => {
    if (err instanceof ZodError) {
      const body: ApiError = {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Request validation failed',
          requestId: request.id,
          details: err.issues.map((issue) => ({
            path: issue.path.join('.'),
            message: issue.message,
          })),
        },
      };
      return reply.status(400).send(body);
    }

    if (err instanceof AppError) {
      const body: ApiError = {
        error: {
          code: err.code,
          message: err.message,
          requestId: request.id,
          ...(err.details !== undefined ? { details: err.details } : {}),
        },
      };
      return reply.status(err.statusCode).send(body);
    }

    const fastifyErr = err as { statusCode?: number; code?: string; message?: string };
    const statusCode =
      typeof fastifyErr.statusCode === 'number' && fastifyErr.statusCode >= 400
        ? fastifyErr.statusCode
        : 500;

    if (statusCode >= 500) {
      request.log.error({ err }, 'Unhandled server error');
    }

    const body: ApiError = {
      error: {
        code: statusCode >= 500 ? 'INTERNAL_SERVER_ERROR' : (fastifyErr.code ?? 'BAD_REQUEST'),
        message:
          statusCode >= 500
            ? 'An unexpected error occurred'
            : (fastifyErr.message ?? 'Bad request'),
        requestId: request.id,
      },
    };
    return reply.status(statusCode).send(body);
  });
}
