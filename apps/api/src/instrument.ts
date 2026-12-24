/**
 * ESM preload entrypoint (`node --import ./dist/instrument.js dist/index.js`).
 * Initializes Sentry and OpenTelemetry before Fastify, Postgres, or Redis modules load.
 */
import * as Sentry from '@sentry/node';
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';
import { OTLPMetricExporter } from '@opentelemetry/exporter-metrics-otlp-http';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { PeriodicExportingMetricReader } from '@opentelemetry/sdk-metrics';
import { NodeSDK } from '@opentelemetry/sdk-node';

const serviceName = process.env.OTEL_SERVICE_NAME ?? 'relay-api';
const environment = process.env.SENTRY_ENVIRONMENT ?? process.env.APP_ENV ?? 'local';
const release = process.env.RELEASE_SHA ?? 'dev';

if (process.env.SENTRY_DSN) {
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment,
    release,
    enableOpenTelemetrySetup: false,
    beforeSend(event) {
      if (event.request?.headers) {
        delete event.request.headers.authorization;
        delete event.request.headers.cookie;
      }
      return event;
    },
  });
}

function parseOtlpHeaders(raw: string | undefined): Record<string, string> {
  if (!raw) return {};
  const headers: Record<string, string> = {};
  for (const part of raw.split(',')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      headers[part.slice(0, idx).trim()] = part.slice(idx + 1).trim();
    }
  }
  return headers;
}

const otlpEndpoint = process.env.OTEL_EXPORTER_OTLP_ENDPOINT;
const otlpHeaders = parseOtlpHeaders(process.env.OTEL_EXPORTER_OTLP_HEADERS);

let sdk: NodeSDK | null = null;

if (otlpEndpoint) {
  process.env.OTEL_TRACES_SAMPLER ??= 'parentbased_traceidratio';
  process.env.OTEL_TRACES_SAMPLER_ARG ??= '0.2';

  const baseUrl = otlpEndpoint.replace(/\/+$/, '');
  const metricReader = new PeriodicExportingMetricReader({
    exporter: new OTLPMetricExporter({
      url: `${baseUrl}/v1/metrics`,
      headers: otlpHeaders,
      timeoutMillis: 10_000,
    }),
    exportIntervalMillis: 15_000,
    exportTimeoutMillis: 5_000,
  });

  sdk = new NodeSDK({
    serviceName,
    traceExporter: new OTLPTraceExporter({
      url: `${baseUrl}/v1/traces`,
      headers: otlpHeaders,
      timeoutMillis: 10_000,
    }),
    metricReaders: [metricReader],
    instrumentations: [
      getNodeAutoInstrumentations({
        '@opentelemetry/instrumentation-fs': { enabled: false },
      }),
    ],
  });

  sdk.start();
}

export async function shutdownTelemetry(): Promise<void> {
  await Promise.allSettled([sdk ? sdk.shutdown() : Promise.resolve(), Sentry.close(2000)]);
}
