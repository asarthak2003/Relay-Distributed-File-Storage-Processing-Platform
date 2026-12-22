import { loadConfig, parseConfig, workerEnvSchema, type WorkerEnv } from '@relay/shared/config';

export type { WorkerEnv };

/**
 * Parse and validate an environment object against the worker schema.
 */
export function parseWorkerEnv(rawEnv: Record<string, string | undefined>): WorkerEnv {
  return parseConfig(workerEnvSchema, rawEnv, 'worker');
}

/**
 * Load root `.env` (only when APP_ENV=local) and validate worker environment variables.
 */
export function loadWorkerEnv(): WorkerEnv {
  return loadConfig(workerEnvSchema, { serviceName: 'worker' });
}
