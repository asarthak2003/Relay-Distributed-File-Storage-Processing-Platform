import type { FastifyInstance } from 'fastify';
import {
  API_PREFIX,
  type HealthResponse,
  type ReadyResponse,
  type SystemStatusResponse,
} from '@relay/shared';
import type { ReadinessProbes } from '../lib/probes.js';

export interface HealthRoutesOptions {
  instanceLabel: string;
  envName: 'local' | 'uat' | 'prod';
  releaseSha: string;
  isShuttingDown: () => boolean;
  probes: ReadinessProbes;
}

export async function registerHealthRoutes(
  app: FastifyInstance,
  options: HealthRoutesOptions,
): Promise<void> {
  // Liveness: confirms process event loop is alive
  app.get(`${API_PREFIX}/health`, async (): Promise<HealthResponse> => {
    return {
      status: 'ok',
      service: 'relay-api',
      instance: options.instanceLabel,
      timestamp: new Date().toISOString(),
    };
  });

  // Readiness: hard-checks Postgres primary ONLY; soft dependencies degrade (200) without leaving LB
  app.get(`${API_PREFIX}/ready`, async (_request, reply) => {
    const [postgres, redis, storage] = await Promise.all([
      options.probes.checkPostgres(),
      options.probes.checkRedis(),
      options.probes.checkStorage(),
    ]);

    const shuttingDown = options.isShuttingDown();
    const pgHealthy = postgres.status === 'ok';
    const ready = pgHealthy && !shuttingDown;

    const overallStatus: ReadyResponse['status'] = !ready
      ? 'unhealthy'
      : redis.status === 'down' || storage.status === 'down'
        ? 'degraded'
        : 'ok';

    const payload: ReadyResponse = {
      status: overallStatus,
      service: 'relay-api',
      instance: options.instanceLabel,
      timestamp: new Date().toISOString(),
      checks: {
        postgres,
        redis,
        storage,
      },
    };

    return reply.status(ready ? 200 : 503).send(payload);
  });

  // Deep diagnostic report (gated to admin role once Phase 2 auth lands; never polled by LB)
  app.get(`${API_PREFIX}/status`, async (_request, reply) => {
    const [postgres, redis, storage] = await Promise.all([
      options.probes.checkPostgres(),
      options.probes.checkRedis(),
      options.probes.checkStorage(),
    ]);

    const shuttingDown = options.isShuttingDown();
    const pgHealthy = postgres.status === 'ok';
    const ready = pgHealthy && !shuttingDown;
    const mem = process.memoryUsage();

    const payload: SystemStatusResponse = {
      status: !ready
        ? 'unhealthy'
        : redis.status === 'down' || storage.status === 'down'
          ? 'degraded'
          : 'ok',
      service: 'relay-api',
      instance: options.instanceLabel,
      timestamp: new Date().toISOString(),
      uptimeSec: Math.round(process.uptime()),
      release: options.releaseSha,
      env: options.envName,
      memoryMb: {
        rss: Math.round(mem.rss / 1_048_576),
        heapUsed: Math.round(mem.heapUsed / 1_048_576),
        heapTotal: Math.round(mem.heapTotal / 1_048_576),
      },
      checks: {
        postgres,
        redis,
        storage,
      },
    };

    return reply.status(ready ? 200 : 503).send(payload);
  });
}
