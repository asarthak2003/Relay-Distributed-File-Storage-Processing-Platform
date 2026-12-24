import { config as loadDotenv } from 'dotenv';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

export const appEnvSchema = z.enum(['local', 'uat', 'prod']).default('local');
export type AppEnv = z.infer<typeof appEnvSchema>;

const clusterEndpointSchema = z.object({
  primary: z.string().min(1, 'Cluster primary connection string is required'),
  replica: z.string().min(1).optional(),
});

export const databaseClustersSchema = z
  .string()
  .min(1, 'DATABASE_CLUSTERS is required')
  .transform((raw, ctx) => {
    try {
      const parsed: unknown = JSON.parse(raw);
      const result = z.record(z.string().min(1), clusterEndpointSchema).safeParse(parsed);
      if (!result.success || Object.keys(result.data).length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            'DATABASE_CLUSTERS must be a non-empty JSON map of { cluster: { primary, replica? } }',
        });
        return z.NEVER;
      }
      return result.data;
    } catch {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'DATABASE_CLUSTERS must be valid JSON',
      });
      return z.NEVER;
    }
  });

export type DatabaseClusters = z.infer<typeof databaseClustersSchema>;

const baseServiceEnvSchema = z.object({
  APP_ENV: appEnvSchema,
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  DATABASE_CLUSTERS: databaseClustersSchema,
  REDIS_URL: z.string().min(1).optional(),
  REDIS_SENTINELS: z.string().min(1).optional(),
  REDIS_KEY_PREFIX: z.string().default('relay:local:'),
  R2_ACCOUNT_ID: z.string().min(1, 'R2_ACCOUNT_ID is required'),
  R2_ENDPOINT: z.string().url('R2_ENDPOINT must be a valid URL'),
  R2_ACCESS_KEY_ID: z.string().min(1, 'R2_ACCESS_KEY_ID is required'),
  R2_SECRET_ACCESS_KEY: z.string().min(1, 'R2_SECRET_ACCESS_KEY is required'),
  R2_BUCKET_NAME: z.string().min(1, 'R2_BUCKET_NAME is required'),
  OTEL_SERVICE_NAME: z.string().optional(),
  OTEL_EXPORTER_OTLP_ENDPOINT: z.string().url().optional(),
  OTEL_EXPORTER_OTLP_HEADERS: z.string().optional(),
  SENTRY_DSN: z.string().url().optional(),
  SENTRY_ENVIRONMENT: z.string().optional(),
  RELEASE_SHA: z.string().default('dev'),
  NODE_NAME: z.string().optional(),
  INSTANCE_ID: z.string().optional(),
});

function withRedisRequirement<T extends z.ZodTypeAny>(schema: T) {
  return schema.superRefine((val, ctx) => {
    const record = val as { REDIS_URL?: string; REDIS_SENTINELS?: string };
    if (!record.REDIS_URL && !record.REDIS_SENTINELS) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['REDIS_URL'],
        message: 'Either REDIS_URL or REDIS_SENTINELS is required',
      });
    }
  });
}

export const apiEnvSchema = withRedisRequirement(
  baseServiceEnvSchema.extend({
    PORT: z.coerce.number().int().positive().default(4000),
    CORS_ORIGIN: z.string().default('http://localhost:5173'),
    TRUSTED_PROXY_CIDRS: z
      .string()
      .default('127.0.0.1/32,10.20.2.0/24,172.16.0.0/12,192.168.0.0/16'),
    SHUTDOWN_DRAIN_MS: z.coerce.number().int().nonnegative().default(10_000),
    SUPABASE_URL: z.string().url('SUPABASE_URL must be a valid URL'),
    SUPABASE_JWKS_URL: z.string().url('SUPABASE_JWKS_URL must be a valid URL'),
    SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
    TURNSTILE_SECRET: z.string().min(1).optional(),
    PLATFORM_CAP_BYTES: z.coerce.number().int().positive().default(6_442_450_944),
  }),
);

export type ApiEnv = z.infer<typeof apiEnvSchema>;

export const workerEnvSchema = withRedisRequirement(
  baseServiceEnvSchema.extend({
    WORKER_CONCURRENCY: z.coerce.number().int().positive().default(2),
    WORKER_HEALTH_PORT: z.coerce.number().int().positive().default(4001),
    WORKER_SHUTDOWN_TIMEOUT_MS: z.coerce.number().int().positive().default(25_000),
  }),
);

export type WorkerEnv = z.infer<typeof workerEnvSchema>;

/**
 * Parse and validate an environment object against a Zod schema.
 */
export function parseConfig<TSchema extends z.ZodTypeAny>(
  schema: TSchema,
  rawEnv: Record<string, string | undefined>,
  serviceName = 'relay',
): z.infer<TSchema> {
  const result = schema.safeParse(rawEnv);
  if (!result.success) {
    const formatted = result.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid ${serviceName} environment configuration:\n${formatted}`);
  }
  return result.data;
}

/**
 * Load root `.env` only when `APP_ENV=local` (default), then validate `process.env`.
 */
export function loadConfig<TSchema extends z.ZodTypeAny>(
  schema: TSchema,
  options?: { serviceName?: string; envFilePath?: string },
): z.infer<TSchema> {
  const currentAppEnv = process.env.APP_ENV ?? 'local';
  if (currentAppEnv === 'local') {
    const rootEnvPath =
      options?.envFilePath ?? fileURLToPath(new URL('../../../../.env', import.meta.url));
    loadDotenv({ path: rootEnvPath });
  }
  return parseConfig(schema, process.env, options?.serviceName);
}
