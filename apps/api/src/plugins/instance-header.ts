import type { FastifyInstance } from 'fastify';

/**
 * Attach `X-Relay-Instance` to every HTTP response to prove load distribution across replicas.
 */
export function registerInstanceHeaderPlugin(app: FastifyInstance, instanceLabel: string): void {
  app.addHook('onSend', async (_request, reply, payload) => {
    reply.header('X-Relay-Instance', instanceLabel);
    return payload;
  });
}
