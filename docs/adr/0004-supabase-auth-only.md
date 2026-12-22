# ADR-0004: Supabase Used Strictly for Authentication

## Context

Building OAuth flows (GitHub, Google), token refresh, and Turnstile CAPTCHA integration from scratch adds security risk without teaching new distributed-systems concepts.

## Decision

Use Supabase Auth solely as the identity provider (`prod` and `uat` projects), verifying JWTs locally in Fastify via `SUPABASE_JWKS_URL`. Application user records live in `global.users` with no foreign key to `auth.users`.

## Consequences

- Zero database coupling to Supabase; local dev and self-hosted clusters remain completely portable.
- Requires a lightweight daily canary sign-in so free Supabase projects do not pause from inactivity.

## Alternatives Rejected

- **Self-hosted GoTrue / custom OAuth:** Unnecessary maintenance burden for auth UI/OAuth security.
