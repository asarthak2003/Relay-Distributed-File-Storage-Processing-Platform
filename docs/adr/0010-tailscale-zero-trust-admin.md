# ADR-0010: Tailscale for Admin SSH and CI Deploy Access

## Context

Exposing SSH (port 22) to the public internet invites brute-force scans and widens the attack surface of Oracle instances.

## Decision

Close port 22 on public security lists and connect admin laptops and ephemeral GitHub Actions CI runners (`tag:ci`) to `tag:relay-node:22` exclusively over Tailscale.

## Consequences

- Zero public administrative ports; `nmap` from the internet sees only 80/443 on the NLB IP.
- Requires keeping Tailscale OAuth credentials valid in GitHub environment secrets.

## Alternatives Rejected

- **Public SSH with IP allowlists:** Home/CI IPs change frequently and still expose port 22 publicly.
