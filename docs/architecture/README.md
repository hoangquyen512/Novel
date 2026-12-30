# Architecture ADRs — index

## Frontend (PWA)

| ID | Title | Status |
|----|-------|--------|
| [ADR-020](./ADR-020-nextjs-app-router.md) | Next.js App Router + TypeScript | Accepted |
| [ADR-021](./ADR-021-state-management.md) | State management split | Accepted |
| [ADR-022](./ADR-022-editor-tiptap.md) | TipTap editor adapter | Accepted |
| [ADR-023](./ADR-023-async-jobs-polling.md) | Async jobs via polling | Accepted |
| [ADR-024](./ADR-024-pwa-workbox.md) | PWA Workbox/Serwist | Accepted |
| [ADR-025](./ADR-025-strangler-migration.md) | Strangler + legacy tools | Accepted |
| [ADR-026](./ADR-026-feature-structure.md) | Feature modules + FSD-lite | Accepted |

## Backend & API

| ID | Title | Status |
|----|-------|--------|
| [ADR-030](./ADR-030-modular-monolith-nestjs.md) | Modular monolith NestJS | Accepted |
| [ADR-031](./ADR-031-postgres-redis-s3.md) | PostgreSQL + Redis + S3 | Accepted |
| [ADR-032](./ADR-032-session-cookie-auth.md) | Session cookie auth | Accepted |
| [ADR-033](./ADR-033-openapi-problem-details.md) | OpenAPI + Problem Details | Accepted |
| [ADR-034](./ADR-034-search-postgres-fts.md) | Postgres FTS search | Accepted |
| [ADR-035](./ADR-035-conversion-strangler.md) | Conversion strangler + Nest front | Accepted |
| [ADR-036](./ADR-036-cqrs-lite-outbox.md) | CQRS lite + outbox | Accepted |

Visual/brand: `design-system/docs/decisions.md` (ADR-001…012).

## Specs & contracts

- FE: [`../superpowers/specs/2026-09-24-frontend-architecture-pwa-design.md`](../superpowers/specs/2026-09-24-frontend-architecture-pwa-design.md)
- BE: [`../superpowers/specs/2026-09-24-backend-architecture-api-design.md`](../superpowers/specs/2026-09-24-backend-architecture-api-design.md)
- OpenAPI: [`../api/openapi-v1.yaml`](../api/openapi-v1.yaml)
- Errors: [`../api/error-catalog.md`](../api/error-catalog.md)
- Permissions: [`../api/permission-matrix.md`](../api/permission-matrix.md)
