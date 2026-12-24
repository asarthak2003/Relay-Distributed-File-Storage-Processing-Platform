import type { FastifyInstance } from 'fastify';

/**
 * Propagate `X-Request-Id` on every response for end-to-end log/trace correlation.
 */
export function registerRequestIdPlugin(app: FastifyInstance): void {
  app.addHook('onSend', async (request, reply, payload) => {
    reply.header('X-Request-Id', request.id);
    return payload;
  });
}
