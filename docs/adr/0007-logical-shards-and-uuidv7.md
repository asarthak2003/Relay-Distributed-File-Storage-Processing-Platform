# ADR-0007: Eight Logical Shards in Schemas with Shard-Tagged UUIDv7 IDs

## Context

Horizontal sharding is needed to demonstrate placement, consistent hashing, scatter-gather, and online resharding without rewriting the application mid-project.

## Decision

Partition user-owned data into 8 fixed logical schemas (`shard_0`..`shard_7`) mapped to physical clusters via `global.shard_placement` (using a consistent-hash ring). Embed the logical shard ID inside the 12 `rand_a` bits of UUIDv7 Relay IDs.

## Consequences

- `logicalShardOf(id)` routes directly without a DB lookup; online resharding moves whole logical shards cleanly via logical replication.
- Cross-user features ("Shared with me", search) require `global.grant_index` and scatter-gather.

## Alternatives Rejected

- **Hashing users directly to physical servers:** Moving a cluster forces re-hashing individual user rows instead of moving coarse logical shards.
