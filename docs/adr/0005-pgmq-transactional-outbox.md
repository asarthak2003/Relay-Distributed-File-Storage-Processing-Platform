# ADR-0005: pgmq Inside PostgreSQL as the Message Queue

## Context

Relay needs durable async queues, visibility timeouts, lease renewal, and Dead Letter Queues for media, scanning, exports, webhooks, and GC.

## Decision

Use `pgmq` inside our Postgres clusters, with one dedicated queue per job type (`media_image`, `media_video`, `media_document`, `security_scan`, `storage_gc`, `exports`, `domain_events`, `webhook_delivery`).

## Consequences

- Enqueueing happens inside the exact same ACID transaction as business writes (transactional outbox for free).
- Zero extra broker cluster to operate or fit inside 12 GB RAM.

## Alternatives Rejected

- **Kafka / RabbitMQ:** Heavy JVM/Erlang footprint on 12 GB nodes and cannot participate in Postgres ACID transactions without a separate outbox relay.
