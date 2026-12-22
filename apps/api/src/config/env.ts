import { apiEnvSchema, loadConfig, parseConfig, type ApiEnv } from '@relay/shared/config';

export type { ApiEnv };

/**
 * Parse and validate an environment object against the API schema.
 */
export function parseEnv(rawEnv: Record<string, string | undefined>): ApiEnv {
  return parseConfig(apiEnvSchema, rawEnv, 'API');
}

/**
 * Load root `.env` (only when APP_ENV=local) and validate process.env.
 */
export function loadEnv(): ApiEnv {
  return loadConfig(apiEnvSchema, { serviceName: 'API' });
}
