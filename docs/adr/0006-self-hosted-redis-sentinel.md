# ADR-0006: Self-Hosted Redis with Sentinel HA

## Context

Upstash's free tier limits commands to 500K/month, which restricts L2 caching, pub/sub invalidation, SSE streams, and multi-layer Lua rate limiters.

## Decision

Run self-hosted Redis (`maxmemory 512mb`, `allkeys-lru`) on the Oracle nodes, upgraded to primary + replica + 3 Sentinels in Phase 9. Keep Redis strictly as a soft dependency.

## Consequences

- Unlimited local/prod Redis commands for caching, Lua rate limiters, and SSE pub/sub.
- Cache/rate-limit state is disposable; Redis failure degrades gracefully rather than failing API readiness.

## Alternatives Rejected

- **Upstash Redis Free Tier:** 500K commands/month ceiling constrains load tests and pub/sub fan-out.
