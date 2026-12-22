# ADR-0002: Control Plane vs. Data Plane Split

## Context

The OCI Always Free Network Load Balancer is capped at 10 Mbps. Routing large file uploads and downloads through the API would saturate the load balancer and API memory.

## Decision

Keep the API strictly as a JSON/SSE control plane. Direct uploads and downloads flow between the browser/CLI and Cloudflare R2 via short-lived presigned URLs; thumbnails/previews are served via a Cloudflare Worker. The API only ever reads the first 4 KB of an uploaded object for magic-byte sniffing.

## Consequences

- API bandwidth stays tiny regardless of file size (up to 1 GiB).
- Requires strict R2 CORS configuration and signed `ContentLength` + `HEAD` verification.

## Alternatives Rejected

- **Proxying uploads through Fastify:** Bottlenecks at the 10 Mbps NLB and ties up API event loops.
