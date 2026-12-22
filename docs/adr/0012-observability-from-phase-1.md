# ADR-0012: Observability from Phase 1 with SLOs in Phase 12

## Context

Adding logging, metrics, and tracing only at the end of a project prevents measuring before/after impacts of caching, indexing, and replication.

## Decision

Ship Grafana Alloy, OTel (`src/instrument.ts`), Pino correlation IDs, Sentry, and UptimeRobot in Phase 1 under a strict 10K active-series budget, extending instrumentation in every phase and formalizing SLOs/burn-rate alerts in Phase 12.

## Consequences

- Every optimization (indexes, L1/L2 cache, fairness) has verifiable before/after dashboards and k6 evidence.
- Metric labels are restricted to low-cardinality templates (never user/file IDs or raw URLs).

## Alternatives Rejected

- **Deferring monitoring to Phase 10+:** Loses baseline telemetry needed to prove architectural improvements.
