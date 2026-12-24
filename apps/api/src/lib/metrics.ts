import { metrics, type Counter, type Histogram } from '@opentelemetry/api';

const meter = metrics.getMeter('relay-api');

const httpRequestsTotal: Counter = meter.createCounter('relay_http_requests_total', {
  description: 'Total HTTP requests partitioned by route template, method, and status class',
});

const httpRequestDurationSeconds: Histogram = meter.createHistogram(
  'relay_http_request_duration_seconds',
  {
    description: 'HTTP request duration in seconds partitioned by route template and method',
    unit: 's',
  },
);

/**
 * Record RED metrics using low-cardinality route templates only (never raw URLs or IDs).
 */
export function recordHttpMetrics(
  routeTemplate: string,
  method: string,
  statusCode: number,
  durationMs: number,
): void {
  const statusClass = `${Math.floor(statusCode / 100)}xx`;
  httpRequestsTotal.add(1, {
    route: routeTemplate,
    method,
    status_class: statusClass,
  });
  httpRequestDurationSeconds.record(durationMs / 1000, {
    route: routeTemplate,
    method,
  });
}
