import os from 'node:os';
import { buildApp } from './app.js';
import { loadEnv } from './config/env.js';
import { shutdownTelemetry } from './instrument.js';
import { createReadinessProbes } from './lib/probes.js';

async function start(): Promise<void> {
  const env = loadEnv();
  const nodeName = env.NODE_NAME ?? os.hostname();
  const instanceId = env.INSTANCE_ID ?? process.env.HOSTNAME ?? 'api';
  const instanceLabel = `${nodeName}/${instanceId}`;

  const probes = createReadinessProbes(env);
  const trustedProxyCidrs = env.TRUSTED_PROXY_CIDRS.split(',')
    .map((cidr) => cidr.trim())
    .filter(Boolean);

  const { app, shutdown } = await buildApp({
    corsOrigin: env.CORS_ORIGIN,
    trustedProxyCidrs,
    shutdownDrainMs: env.SHUTDOWN_DRAIN_MS,
    instanceLabel,
    envName: env.APP_ENV,
    releaseSha: env.RELEASE_SHA,
    logLevel: env.LOG_LEVEL,
    probes,
  });

  const handleSignal = async (signal: string) => {
    try {
      await shutdown.initiateShutdown(signal);
      await shutdownTelemetry();
      process.exit(0);
    } catch (err) {
      app.log.error({ err }, 'Error during graceful shutdown');
      process.exit(1);
    }
  };

  process.on('SIGINT', () => void handleSignal('SIGINT'));
  process.on('SIGTERM', () => void handleSignal('SIGTERM'));

  await app.listen({ port: env.PORT, host: '0.0.0.0' });
}

start().catch((err) => {
  console.error('Failed to start relay-api:', err);
  process.exit(1);
});
