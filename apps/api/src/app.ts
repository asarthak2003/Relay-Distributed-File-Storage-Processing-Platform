import cors from '@fastify/cors';
import Fastify, { type FastifyInstance } from 'fastify';
import type { HealthResponse } from '@relay/shared';

export interface AppConfig {
  corsOrigin: string;
  logLevel?: 'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace';
}

/**
 * Build and configure the Fastify application instance.
 */
export async function buildApp(config: AppConfig): Promise<FastifyInstance> {
  const app = Fastify({
    logger: {
      level: config.logLevel ?? 'info',
    },
  });

  await app.register(cors, {
    origin: config.corsOrigin.split(',').map((origin) => origin.trim()),
    credentials: true,
  });

  app.get('/health', async (): Promise<HealthResponse> => {
    return {
      status: 'ok',
      service: 'relay-api',
      timestamp: new Date().toISOString(),
    };
  });

  return app;
}
