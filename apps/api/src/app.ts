import cors from '@fastify/cors';
import { trace } from '@opentelemetry/api';
import Fastify, { type FastifyInstance } from 'fastify';
import { randomUUID } from 'node:crypto';
import os from 'node:os';
import { recordHttpMetrics } from './lib/metrics.js';
import type { ReadinessProbes } from './lib/probes.js';
import { registerErrorHandler } from './plugins/error-handler.js';
import { createShutdownController, type ShutdownController } from './plugins/graceful-shutdown.js';
import { registerInstanceHeaderPlugin } from './plugins/instance-header.js';
import { registerRequestIdPlugin } from './plugins/request-id.js';
import { registerHealthRoutes } from './routes/health.routes.js';

export interface AppConfig {
  corsOrigin: string;
  trustedProxyCidrs?: string[];
  shutdownDrainMs?: number;
  instanceLabel?: string;
  envName?: 'local' | 'uat' | 'prod';
  releaseSha?: string;
  logLevel?: 'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace';
  probes: ReadinessProbes;
}

export interface BuiltApp {
  app: FastifyInstance;
  shutdown: ShutdownController;
  instanceLabel: string;
}

const SAFE_REQUEST_ID = /^[a-zA-Z0-9._-]{1,128}$/;

/**
 * Build and configure the Fastify application instance with v2 resilience and observability defaults.
 */
export async function buildApp(config: AppConfig): Promise<BuiltApp> {
  const instanceLabel = config.instanceLabel ?? os.hostname();
  const trustedProxies = config.trustedProxyCidrs ?? ['127.0.0.1/32', '10.20.2.0/24'];

  const app = Fastify({
    trustProxy: trustedProxies,
    keepAliveTimeout: 65_000,
    requestTimeout: 30_000,
    bodyLimit: 1_048_576,
    requestIdHeader: 'x-request-id',
    genReqId(req) {
      const incoming = req.headers['x-request-id'];
      if (typeof incoming === 'string' && SAFE_REQUEST_ID.test(incoming)) {
        return incoming;
      }
      return randomUUID();
    },
    logger: {
      level: config.logLevel ?? 'info',
      redact: ['req.headers.authorization', 'req.headers.cookie'],
      mixin() {
        const span = trace.getActiveSpan();
        const spanCtx = span?.spanContext();
        return {
          instance: instanceLabel,
          ...(spanCtx ? { traceId: spanCtx.traceId, spanId: spanCtx.spanId } : {}),
        };
      },
    },
  });

  const shutdown = createShutdownController(app, {
    drainMs: config.shutdownDrainMs ?? 10_000,
    onClose: () => config.probes.close(),
  });

  registerErrorHandler(app);
  registerRequestIdPlugin(app);
  registerInstanceHeaderPlugin(app, instanceLabel);

  app.addHook('onResponse', async (request, reply) => {
    const routeTemplate = request.routeOptions?.url ?? 'unmatched';
    recordHttpMetrics(routeTemplate, request.method, reply.statusCode, reply.elapsedTime);
  });

  await app.register(cors, {
    origin: config.corsOrigin.split(',').map((origin) => origin.trim()),
    credentials: true,
    exposedHeaders: ['X-Relay-Instance', 'X-Request-Id', 'X-Relay-Edge-Node'],
  });

  await registerHealthRoutes(app, {
    instanceLabel,
    envName: config.envName ?? 'local',
    releaseSha: config.releaseSha ?? 'dev',
    isShuttingDown: () => shutdown.isShuttingDown(),
    probes: config.probes,
  });

  return { app, shutdown, instanceLabel };
}
