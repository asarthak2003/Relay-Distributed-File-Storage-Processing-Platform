# ADR-0011: Terraform and cloud-init for Node Provisioning

## Context

Oracle Always Free nodes can be stopped or lost, and rebuilding two A1 nodes + witness by hand is slow and error-prone.

## Decision

Define the VCN, subnets, security lists, NLB, and compute instances in Terraform (`infra/terraform/`) with remote state in Oracle Object Storage, bootstrapping Docker and Tailscale via `cloud-init`.

## Consequences

- Any lost node can be replaced deterministically with `terraform apply` and rejoined to Patroni/Sentinel.
- Drift checks (`terraform plan`) verify infrastructure matches code.

## Alternatives Rejected

- **Manual OCI Console setup:** Slow recovery time and undocumented firewall/routing state.
