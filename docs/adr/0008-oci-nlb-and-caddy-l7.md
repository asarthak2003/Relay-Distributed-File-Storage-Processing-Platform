# ADR-0008: OCI Network Load Balancer (L4) in Front of Caddy (L7)

## Context

Relay needs automatic TLS, active HTTP health checks, `least_conn` balancing for SSE, and cross-node failover without paying for an enterprise cloud L7 ALB.

## Decision

Use OCI's Always Free L4 Network Load Balancer (source IP preservation enabled) forwarding TCP 80/443 to Caddy (`xcaddy` with DuckDNS DNS-01 + shared Redis cert storage) on each node, which reverse-proxies to all API replicas across both nodes.

## Consequences

- Clear two-tier L4 + L7 architecture with cluster-shared Let's Encrypt certs and SSE `flush_interval -1`.
- API trusts only the private subnet CIDR for `X-Forwarded-For` to prevent IP spoofing.

## Alternatives Rejected

- **Single-node Nginx only:** Single point of failure if one compute node stops or restarts.
