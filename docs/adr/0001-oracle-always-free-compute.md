# ADR-0001: Oracle Always Free ARM for All Compute

## Context

Relay requires always-on API replicas, multi-node load balancing, PostgreSQL replication/failover, Redis Sentinel, ClamAV scanning, and FFmpeg video transcoding at $0 cost.

## Decision

Run all compute on Oracle Cloud Always Free instances: two `VM.Standard.A1.Flex` nodes (2 OCPU, 12 GB RAM each) in separate fault domains plus one `VM.Standard.E2.1.Micro` witness node.

## Consequences

- Zero idle sleep/cold starts and sufficient CPU/RAM for FFmpeg and ClamAV.
- Must respect the 4 OCPU / 24 GB / 200 GB block limit and avoid Oracle's idle-reclaim threshold via real workload + scheduled maintenance jobs + watchdog recovery.

## Alternatives Rejected

- **Render Free Web Services:** 750 hours/month workspace limit, 15-minute idle spin-down, 512 MB RAM (insufficient for FFmpeg/ClamAV), and no true multi-node DB replication.
