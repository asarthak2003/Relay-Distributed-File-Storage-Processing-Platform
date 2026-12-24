import http from 'node:http';
import os from 'node:os';
import { healthResponseSchema, type HealthResponse } from '@relay/shared';
import { loadWorkerEnv } from './config/env.js';
import { shutdownWorkerTelemetry } from './instrument.js';

export interface WorkerRuntime {
  trackJob(jobPromise: Promise<void>): void;
  isShuttingDown(): boolean;
  inFlightCount(): number;
  drain(timeoutMs: number): Promise<void>;
}

/**
 * Tracks active jobs so SIGTERM/SIGINT stops polling and waits for in-flight jobs to finish.
 */
export function createWorkerRuntime(): WorkerRuntime {
  const inFlight = new Set<Promise<void>>();
  let shuttingDown = false;

  return {
    trackJob(jobPromise) {
      inFlight.add(jobPromise);
      void jobPromise.finally(() => {
        inFlight.delete(jobPromise);
      });
    },
    isShuttingDown() {
      return shuttingDown;
    },
    inFlightCount() {
      return inFlight.size;
    },
    async drain(timeoutMs: number) {
      shuttingDown = true;
      if (inFlight.size === 0) {
        return;
      }
      await Promise.race([
        Promise.allSettled(Array.from(inFlight)),
        new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
      ]);
    },
  };
}

function startWorkerHealthServer(
  port: number,
  instanceLabel: string,
  runtime: WorkerRuntime,
): http.Server {
  const server = http.createServer((req, res) => {
    if (req.url === '/health' && req.method === 'GET') {
      const payload: HealthResponse = healthResponseSchema.parse({
        status: runtime.isShuttingDown() ? 'degraded' : 'ok',
        service: 'relay-worker',
        instance: instanceLabel,
        timestamp: new Date().toISOString(),
      });
      res.writeHead(runtime.isShuttingDown() ? 503 : 200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(payload));
      return;
    }

    res.writeHead(404);
    res.end();
  });

  server.listen(port, '0.0.0.0');
  return server;
}

function startWorker(): void {
  const env = loadWorkerEnv();
  const nodeName = env.NODE_NAME ?? os.hostname();
  const instanceLabel = `${nodeName}/${env.INSTANCE_ID ?? 'worker'}`;
  const runtime = createWorkerRuntime();
  const healthServer = startWorkerHealthServer(env.WORKER_HEALTH_PORT, instanceLabel, runtime);

  console.info(
    `[relay-worker] initialized (${instanceLabel}, env=${env.APP_ENV}, concurrency=${env.WORKER_CONCURRENCY})`,
  );

  const timer = setInterval(() => {
    // Phase 6 replaces this stub with per-job-type pgmq queue consumers (media_image, media_video, etc.).
  }, 30_000);

  let shutdownPromise: Promise<void> | null = null;
  const shutdown = (signal: string) => {
    if (shutdownPromise) return;
    console.info(
      `[relay-worker] received ${signal}, draining ${runtime.inFlightCount()} in-flight job(s)...`,
    );
    clearInterval(timer);

    shutdownPromise = (async () => {
      await runtime.drain(env.WORKER_SHUTDOWN_TIMEOUT_MS);
      await new Promise<void>((resolve) => healthServer.close(() => resolve()));
      await shutdownWorkerTelemetry();
      process.exit(0);
    })();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

// Run only when executed directly as an entrypoint (not during Vitest unit tests)
if (process.env.VITEST !== 'true') {
  startWorker();
}
