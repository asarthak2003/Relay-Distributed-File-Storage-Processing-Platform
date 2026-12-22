import { loadWorkerEnv } from './config/env.js';

function startWorker(): void {
  const env = loadWorkerEnv();
  console.info(
    `[relay-worker] initialized in ${env.NODE_ENV} mode (bucket: ${env.R2_BUCKET_NAME})`,
  );

  const timer = setInterval(() => {
    // Phase 6 replaces this stub with per-job-type pgmq queue consumers (media_image, media_video, etc.).
  }, 30_000);

  const shutdown = (signal: string) => {
    console.info(`[relay-worker] received ${signal}, shutting down...`);
    clearInterval(timer);
    process.exit(0);
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startWorker();
