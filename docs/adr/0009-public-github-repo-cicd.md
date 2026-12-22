# ADR-0009: Public GitHub Repository for CI/CD and GHCR

## Context

Private GitHub repos cap free Actions minutes at 2,000/month and do not include unlimited free arm64 build minutes.

## Decision

Keep the GitHub repository public, enforce Gitleaks secret scanning and branch protection on `uat` and `main`, and publish arm64 Docker images as public GHCR packages.

## Consequences

- Unlimited free `ubuntu-24.04-arm` and `ubuntu-latest` CI minutes and free GHCR hosting.
- Strict requirement that no `.env`, `.tfvars`, or credentials ever enter Git history (`rss/` stays gitignored).

## Alternatives Rejected

- **Private repo + self-hosted runners:** Consumes limited Oracle ARM RAM for builds and hits the 2,000-minute cap quickly.
