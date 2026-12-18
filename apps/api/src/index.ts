import { buildApp } from './app.js';
import { loadEnv } from './config/env.js';

async function start(): Promise<void> {
  const env = loadEnv();
  const app = await buildApp({
    corsOrigin: env.CORS_ORIGIN,
    logLevel: env.LOG_LEVEL,
  });

  const shutdown = async (signal: string) => {
    app.log.info({ signal }, 'Shutting down relay-api...');
    await app.close();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  await app.listen({ port: env.PORT, host: '0.0.0.0' });
}

start().catch((err) => {
  console.error('Failed to start relay-api:', err);
  process.exit(1);
});
