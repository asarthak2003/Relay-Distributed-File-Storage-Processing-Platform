# ADR-0003: Self-Hosted PostgreSQL 18 with Patroni and etcd

## Context

Demonstrating replication, read/write splitting, read-your-writes, PITR, and horizontal sharding requires full control over WAL streaming, `pg_cron`, `pgmq`, and multiple clusters.

## Decision

Run a custom `postgres:18-bookworm` container (`relay-postgres`) orchestrated by Patroni + 3-member etcd across two clusters (`pg-a` and `pg-b`), backed up via pgBackRest to Oracle Object Storage.

## Consequences

- Full control over extensions, replication, logical shard moves, and backups at $0.
- Operational ownership of failover drills, backups, and upgrades falls on Relay's runbooks.

## Alternatives Rejected

- **Supabase Free PostgreSQL:** 500 MB cap, no read replicas, no PITR, and no multi-cluster sharding.
