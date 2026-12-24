import { HeadBucketCommand, S3Client } from '@aws-sdk/client-s3';
import Redis from 'ioredis';
import postgres from 'postgres';
import type { DependencyCheck } from '@relay/shared';
import type { ApiEnv } from '../config/env.js';

export interface ReadinessProbes {
  checkPostgres(): Promise<DependencyCheck>;
  checkRedis(): Promise<DependencyCheck>;
  checkStorage(): Promise<DependencyCheck>;
  close(): Promise<void>;
}

async function runTimedCheck(
  required: boolean,
  timeoutMs: number,
  fn: () => Promise<void>,
): Promise<DependencyCheck> {
  const startedAt = performance.now();
  try {
    await Promise.race([
      fn(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error(`Timeout after ${timeoutMs}ms`)), timeoutMs),
      ),
    ]);
    return {
      status: 'ok',
      latencyMs: Math.round(performance.now() - startedAt),
      required,
    };
  } catch (err: unknown) {
    let errorMessage = 'Unknown error';
    if (err instanceof Error) {
      const meta = (err as { $metadata?: { httpStatusCode?: number } }).$metadata;
      const base = err.message && err.message !== 'UnknownError' ? err.message : err.name;
      errorMessage = meta?.httpStatusCode ? `${base} (HTTP ${meta.httpStatusCode})` : base;
    }
    return {
      status: 'down',
      latencyMs: Math.round(performance.now() - startedAt),
      required,
      error: errorMessage,
    };
  }
}

/**
 * Build live dependency probes for Postgres primary (hard), Redis (soft), and R2/MinIO (soft).
 */
export function createReadinessProbes(env: ApiEnv): ReadinessProbes {
  const primaryCluster = env.DATABASE_CLUSTERS['pg-a'] ?? Object.values(env.DATABASE_CLUSTERS)[0];
  if (!primaryCluster) {
    throw new Error('No database cluster configured in DATABASE_CLUSTERS');
  }

  const sql = postgres(primaryCluster.primary, {
    prepare: false,
    max: 3,
    idle_timeout: 20,
    connect_timeout: 2,
  });

  const redis = env.REDIS_URL
    ? new Redis(env.REDIS_URL, {
        lazyConnect: true,
        enableOfflineQueue: false,
        maxRetriesPerRequest: 1,
        connectTimeout: 1000,
        commandTimeout: 1000,
      })
    : null;

  // Prevent unhandled error event crashes when Redis is intentionally down
  redis?.on('error', () => {});

  const s3 = new S3Client({
    region: 'auto',
    endpoint: env.R2_ENDPOINT,
    forcePathStyle: true,
    credentials: {
      accessKeyId: env.R2_ACCESS_KEY_ID,
      secretAccessKey: env.R2_SECRET_ACCESS_KEY,
    },
    maxAttempts: 1,
  });

  return {
    checkPostgres() {
      return runTimedCheck(true, 1500, async () => {
        await sql`SELECT 1`;
      });
    },
    checkRedis() {
      return runTimedCheck(false, 1000, async () => {
        if (!redis) {
          throw new Error('Redis Sentinel probe not yet configured');
        }
        if (redis.status === 'wait') {
          await redis.connect();
        }
        const pong = await redis.ping();
        if (pong !== 'PONG') {
          throw new Error(`Unexpected PING reply: ${pong}`);
        }
      });
    },
    checkStorage() {
      return runTimedCheck(false, 1500, async () => {
        await s3.send(new HeadBucketCommand({ Bucket: env.R2_BUCKET_NAME }), {
          abortSignal: AbortSignal.timeout(1500),
        });
      });
    },
    async close() {
      await Promise.allSettled([sql.end({ timeout: 2 }), redis ? redis.quit() : Promise.resolve()]);
      s3.destroy();
    },
  };
}
