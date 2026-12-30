# Backend Architecture & API — QinComic

**Date:** 2026-09-24  
**Status:** Approved (chat) — awaiting review of this written spec  
**Product:** Nền tảng đăng & đọc truyện (Wattpad-like), mở rộng từ Download and Change  
**Aligns with:** [FE architecture](./2026-09-24-frontend-architecture-pwa-design.md), ADR-020…026, `design-system/`, `qa/`

## Goal

Thiết kế backend modular monolith + API contract-first phục vụ PWA/mobile-first, SEO SSR, đọc nhiều–ghi ít, giữ module tải/đổi ver Express trong suốt strangler.

## Non-goals

- Không triển khai microservices ngay.
- Không monetization runtime (flag OFF đến P3).
- Không thay thế logic CHANGE-VER/DOCX/WEB-FETCH trong bước đầu — chỉ facade + queue.
- Không đưa ra kết luận pháp lý; chỉ yêu cầu kỹ thuật cần pháp chế xác nhận.

## Assumptions (locked)

| ID | Assumption |
|----|------------|
| B-01 | Legacy = Express `server.js` trên Render; admin cookie HMAC; chưa có PG nền tảng. |
| B-02 | Stack mới: NestJS TS `apps/api`, PostgreSQL 16, Redis, S3-compatible (R2/S3), CDN. |
| B-03 | Auth = session cookie HttpOnly + Secure + SameSite=Lax + CSRF; session store Redis. |
| B-04 | Quy mô thiết kế **mức M** (~20–50k DAU đọc). |
| B-05 | Search P1 = PostgreSQL FTS + unaccent/trigram; Meilisearch optional P2. |
| B-06 | Jobs = BullMQ + **polling** P1 (SSE P2). |
| B-07 | **Proxy production: Nest front**; mount/proxy `/tools/*` + legacy `/api/*` tools sang Express. |
| B-08 | Brand QinComic; API prefix `/api/v1`; package contract `packages/api-contract`. |

## Decisions (ADRs)

| ADR | Decision |
|-----|----------|
| [ADR-030](../../architecture/ADR-030-modular-monolith-nestjs.md) | Modular monolith NestJS |
| [ADR-031](../../architecture/ADR-031-postgres-redis-s3.md) | PostgreSQL + Redis + object storage |
| [ADR-032](../../architecture/ADR-032-session-cookie-auth.md) | Session cookie + CSRF |
| [ADR-033](../../architecture/ADR-033-openapi-problem-details.md) | OpenAPI contract-first + RFC 9457 |
| [ADR-034](../../architecture/ADR-034-search-postgres-fts.md) | Postgres FTS P1 |
| [ADR-035](../../architecture/ADR-035-conversion-strangler.md) | Conversion facade + Express legacy |
| [ADR-036](../../architecture/ADR-036-cqrs-lite-outbox.md) | CQRS lite + transactional outbox |

**Artifacts for FE (parallel work):**

- OpenAPI: [`docs/api/openapi-v1.yaml`](../../api/openapi-v1.yaml)
- Error catalog: [`docs/api/error-catalog.md`](../../api/error-catalog.md)
- Permission matrix: [`docs/api/permission-matrix.md`](../../api/permission-matrix.md)

---

## 1. Overall architecture

### 1.1 Style

Modular monolith in `apps/api` (NestJS). Clear bounded contexts; no cross-module table access; communicate via public application APIs or domain events (outbox). Split to services only when criteria in ADR-030 met.

### 1.2 Module map

| Module | Responsibility | Owns (examples) |
|--------|----------------|-----------------|
| Identity | Users, sessions, consents, capabilities | `users`, `sessions`, `user_consents`, roles |
| Catalog | Stories, genres, tags, age rating | `stories`, `genres`, `story_genres` |
| Authoring | Drafts, chapters, versions, optimistic lock | `chapters`, `chapter_versions` |
| Reading | Progress, library shelf | `reading_progress`, `library_items` |
| Discovery | Search, rankings, filters | read models / search columns |
| Community | Comments, votes, follows | `comments`, `votes`, `follows` |
| Notification | In-app (+ push later) | `notifications` |
| Analytics | Author dashboard aggregates | `story_stats`, flush from Redis |
| Conversion | Jobs, export policy, legacy bridge | `export_jobs` |
| Moderation | Reports, admin actions, audit | `reports`, `admin_audit_logs` |
| Monetization | Stub / flag-gated | — |

### 1.3 Layering

`HTTP controller → application use case (BR-ID) → domain → repository/adapter`

Policy checks run in application layer before mutation. Controllers never embed business rules.

### 1.4 Events & workers

Transactional outbox → BullMQ workers: reindex, notify, CDN/Redis purge, image variants, stats flush, conversion execution (calls Express legacy or in-process bridge).

### 1.5 CQRS lite

Write models normalized; read models: sanitized HTML chapter, story cards, counters async (view delay ≤ 5 min; dashboard ≤ 60s).

### 1.6 Stateless app tier

No local session/files on API instances. Sessions Redis; blobs S3; horizontal scale behind reverse proxy.

### 1.7 Edge / proxy (confirmed)

```text
Client / Next SSR
    → Nest (`apps/api`)  /api/v1/*, SSR data, health, sitemaps
    → Nest proxies /tools/* and legacy tool routes → Express (server.js)
Express remains runnable standalone for rollback.
```

Update note vs earlier FE default (Express front): **Nest front** was confirmed for API-first clarity; FE ADR-025 strangler still valid (shared cookie domain, `/tools` legacy).

---

## 2. API design

### 2.1 Conventions

- REST, `/api/v1`, OpenAPI 3.1 contract-first.
- Slug URLs: `/stories/{slug}`, `/stories/{slug}/chapters/{number}`.
- Cursor pagination for infinite scroll; offset for SEO page URLs.
- Soft delete via `deleted_at`.
- Times: ISO 8601 UTC.
- Idempotency-Key on selected POSTs (progress sync, shelf add, job create).
- Optimistic concurrency: `version` + `If-Match` → 409 `CONFLICT_VERSION` + current body.
- Rate limits: 429 + `Retry-After` + `X-RateLimit-*`.
- `X-Request-Id` echoed.
- Feature flags endpoint; disabled features → 403 `FEATURE_DISABLED` (not vague 404).
- Deprecation: `Deprecation` + `Sunset` headers; maintain v1 min 6 months after v2.

### 2.2 Cache policy

| Endpoint class | Cache-Control | Notes |
|----------------|---------------|-------|
| Public story/chapter | `public, s-maxage=60, stale-while-revalidate=300` | ETag; If-None-Match |
| Discovery/search | `public, s-maxage=30` | |
| `/me/*`, progress, jobs | `private, no-store` | Never SW-cache |
| Downloads signed URL | short-lived; CDN optional signed |

On `ChapterPublished` / `StoryUpdated`: purge Redis keys + CDN tags `story:{id}`, `chapter:{id}`; notify Next `revalidateTag` via internal webhook (shared secret).

### 2.3 Error shape (RFC 9457)

```json
{
  "type": "https://api.qincomic.local/problems/validation-failed",
  "title": "Validation Failed",
  "status": 400,
  "detail": "Dữ liệu không hợp lệ.",
  "code": "VALIDATION_FAILED",
  "instance": "/api/v1/stories",
  "requestId": "01J…",
  "errors": [{ "field": "title", "code": "REQUIRED", "message": "Bắt buộc nhập tiêu đề." }]
}
```

Full catalog: `docs/api/error-catalog.md`.

### 2.4 Capabilities

`GET /api/v1/me/capabilities` returns global + optional resource-scoped actions for FE `useCan`. Server re-checks on every write.

### 2.5 Long jobs

`POST /api/v1/jobs` → **202** + `Location: /api/v1/jobs/{id}`; poll GET; cancel/retry; result download with `Content-Disposition` and correct MIME; Range support where applicable.

### 2.6 MVP endpoint groups

See OpenAPI for full schemas. Groups: auth/session, me/profile/capabilities, stories, chapters/versions, reading progress + library, discovery/search, comments/votes/follows, notifications, reports, jobs/export, admin moderation, feature-flags, health, sitemap.

---

## 3. Data & storage

### 3.1 ERD

```mermaid
erDiagram
  users ||--o{ sessions : has
  users ||--o{ user_consents : records
  users ||--o{ stories : authors
  stories ||--o{ chapters : contains
  chapters ||--o{ chapter_versions : history
  stories ||--o{ story_genres : tagged
  genres ||--o{ story_genres : tags
  users ||--o{ library_items : shelves
  users ||--o{ reading_progress : tracks
  users ||--o{ comments : writes
  users ||--o{ votes : casts
  users ||--o{ follows : follows
  users ||--o{ reports : opens
  users ||--o{ notifications : receives
  users ||--o{ export_jobs : requests
  stories ||--o{ export_jobs : exports
  users ||--o{ admin_audit_logs : acts
  outbox_events ||--|| users : optional_actor
```

**Conventions:** ULID PKs; `timestamptz`; soft delete where needed; unique `stories.slug`; unique `(story_id, number)` chapters; indexes for progress `(user_id, story_id)`, library `(user_id, story_id)`, search normalized columns + GIN/trigram.

### 3.2 Chapter content

- `content_json` TipTap doc (authoring source).
- `content_html_sanitized` server-generated only (XSS filter); used for read/SSR.
- `chapter_versions` on publish and milestone autosave; restore = new version row + bump `version`.

### 3.3 Counters

Redis buffers → periodic flush; view dedupe key `(viewer_hash, chapter_id, time_bucket)`.

### 3.4 Search P1

`search_normalized` (lowercase, strip accents) + `to_tsvector` Vietnamese config / simple+unaccent; trigram for typo-tolerant `ILIKE`/`%`. Sync via outbox on story/chapter change.

### 3.5 Files

Presigned upload; magic-byte validation; max size; image variants WebP/AVIF; lifecycle GC for failed uploads; CDN in front of bucket.

### 3.6 Backup & migration

- PG: daily snapshots + WAL/PITR on managed offering when available.
- R2/S3 versioning for exports/covers.
- Legacy data: feedback/admin only → one-shot import script; no story corpus yet.
- Test reset: dedicated DB; never point reset at production (`NODE_ENV` + allowlist guard).

---

## 4. Security, authz, legal (technical)

### 4.1 Auth

Register/login password (argon2id); lockout after N failures; password reset tokens; session revoke-all; OAuth Google/Facebook attach to session (P1.1). CSRF double-submit or synchronizer token for cookie mutating requests.

### 4.2 Authz

Central `Policy.authorize(principal, action, resource)`; matrix in `docs/api/permission-matrix.md`; ownership checks; parameterized tests `[TC-AUTHZ-…]` covering matrix cells.

### 4.3 API protection

Rate limit per user+IP by route class; Zod/DTO validation; IDOR tests; parameterized queries; CORS allowlist; security headers; upload checks; comment abuse limits; OWASP API Top 10 checklist in runbook.

### 4.4 Content & legal — **confirm with legal**

Technical hooks (not legal advice):

- Consent records: subject, time, policy version, purposes; no pre-ticked marketing.
- Account export / delete workflows with audit; soft-delete vs anonymize public content — legal decides SLA (note ND 13/2023 and later ND 356/2025 / BVDLCN developments).
- `age_rating` including `eighteen_plus` + gate.
- Copyright report state machine: open → notice → temporary_takedown → resolved/counter.
- Author ToS version stamped on `become-author`.
- Admin audit log.
- Plagiarism detection = P3+.

### 4.5 Secrets

Env / secret manager only; separate per environment; never in repo or `NEXT_PUBLIC_*`.

---

## 5. Performance, reliability, ops

| Class | p95 target (scale M) |
|-------|----------------------|
| GET public story | ≤ 100 ms origin |
| GET public chapter | ≤ 150 ms |
| PUT progress batch | ≤ 200 ms |
| POST job enqueue | ≤ 300 ms |
| Search | ≤ 250 ms |

N+1 forbidden in list endpoints; connection pool; heavy work on queues; horizontal API; chapter-drop fan-out via async notify.

Observability: JSON logs + requestId, metrics, OTel traces, `/health` `/ready`, error tracker, alerts on 5xx and queue lag.

Envs: local (Compose: PG+Redis+MinIO+api+web), dev, staging, prod. CI: lint, unit, integration (testcontainers), OpenAPI contract, authz matrix, optional k6 on staging. Zero-downtime deploy + migrate forward; rollback: previous image + migrate down only if safe (prefer expand/contract).

Cost hotspots: CDN bandwidth, export storage, Redis memory, future search cluster.

---

## 6. Quality & testing

- Unit domain; integration real PG; contract vs OpenAPI; authz matrix; load on read path; basic security tests.
- Test titles include `[TC-…]` → JUnit XML for QA skill.
- Seeds/factories for guest, reader, author, moderator, admin.
- ADRs for every major decision (this set ADR-030…036).

---

## 7. Implementation sequence (after plan approval)

| Step | Scope | Rollback |
|------|-------|----------|
| (a) | Scaffold api, CI, migrations, seed, obs | Don't route prod traffic |
| (b) | Identity, sessions, policy, matrix | Flag off `/api/v1/auth` |
| (c) | Stories/chapters, versions, If-Match | Flag |
| (d) | Reading progress, shelf, idempotent sync | Flag |
| (e) | Search/discovery | Flag |
| (f) | Jobs + Express bridge | Keep raw Express UI |
| (g) | Community + notifications | Flag |
| (h) | Moderation/admin | Flag |
| (i) | Load test, harden security | — |

Before/at start of (a): keep OpenAPI + catalogs published for FE MSW mocks.

---

## 8. Open questions (non-blocking)

1. Managed PG/Redis vendor on Render vs external (Neon/Upstash) — pick at deploy time.
2. Exact ToS/Privacy policy URLs and versioning scheme — product/legal.
3. OAuth providers order (Google first?) — product.
4. Domain name for production API/CDN — ops.

## 9. Success criteria (foundation)

- [ ] `apps/api` boots with migrations + seed roles.
- [ ] OpenAPI served/validated; FE can mock from `packages/api-contract`.
- [ ] Login session cookie works cross Next + API on shared domain locally.
- [ ] Chapter publish bumps version; conflict returns 409.
- [ ] Progress batch idempotent.
- [ ] Job 202 + poll works against stub worker; legacy `/tools` still up.
- [ ] Accent-insensitive search smoke test green.
- [ ] Authz matrix tests cover MVP actions.

