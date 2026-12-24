import type { FastifyInstance } from 'fastify';

export interface ShutdownController {
  isShuttingDown(): boolean;
  initiateShutdown(signal: string): Promise<void>;
}

/**
 * Graceful shutdown sequence for load-balanced Fastify instances:
 * 1. Flip readiness (/v1/ready) to 503 immediately.
 * 2. Wait `drainMs` (default 10s = 2x Caddy health check interval) so LB stops routing new traffic.
 * 3. Close Fastify (drains in-flight requests) and release external clients.
 */
export function createShutdownController(
  app: FastifyInstance,
  options: {
    drainMs: number;
    onClose?: () => Promise<void>;
  },
): ShutdownController {
  let shuttingDown = false;
  let shutdownPromise: Promise<void> | null = null;

  return {
    isShuttingDown() {
      return shuttingDown;
    },
    async initiateShutdown(signal: string) {
      if (shutdownPromise) {
        return shutdownPromise;
      }
      shuttingDown = true;
      app.log.info({ signal, drainMs: options.drainMs }, 'Initiating graceful shutdown');

      shutdownPromise = (async () => {
        if (options.drainMs > 0) {
          await new Promise((resolve) => setTimeout(resolve, options.drainMs));
        }
        await app.close();
        if (options.onClose) {
          await options.onClose();
        }
      })();

      return shutdownPromise;
    },
  };
}
