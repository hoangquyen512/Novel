# Frontend Architecture & PWA — Story Platform

**Date:** 2026-09-24  
**Status:** Approved (chat) — awaiting review of this written spec  
**Product:** Nền tảng đăng & đọc truyện (kiểu Wattpad), mở rộng từ tool Download and Change  
**Related:** `design-system/` (Style C — Midnight Teal), `qa/`, Express modules hiện có

## Goal

Thiết kế và dựng khung frontend TypeScript chạy tốt trên điện thoại Android/iOS, cài được lên màn hình chính (PWA), SEO cho trang truyện/chương, giữ module tải/đổi ver hiện có trong suốt quá trình chuyển đổi (strangler).

## Non-goals (phạm vi spec này)

- Không implement đầy đủ nghiệp vụ Wattpad (community đầy đủ, kiếm tiền, push).
- Không thay thế logic Express của CHANGE-VER / DOCX-PDF / WEB-FETCH trong bước đầu.
- Không thiết kế lại visual brand (đã chốt ở design-system ADR-001…012).

## Assumptions (đã dùng khi thiếu thông tin)

| ID | Assumption |
|----|------------|
| A-01 | Backend giai đoạn 1: NestJS `apps/api` + Express legacy; REST `/api/v1/*` contract-first (OpenAPI). |
| A-02 | Auth mục tiêu: session cookie HttpOnly + Secure + SameSite=Lax, cùng domain; CSRF cho mutating. |
| A-03 | Backend là nguồn sự thật phân quyền; FE chỉ phản ánh qua capability + `useCan`. |
| A-04 | Brand **QinComic** (DS ADR-011); package id `qincomic-web`; logo Panel Q (DS ADR-012). |
| A-05 | Monetization & Web Push: feature flag OFF đến P3. |
| A-06 | Design-system tokens + Tailwind/Radix pattern (DS ADR-010); skin Midnight Teal, không palette mặc định shadcn. |

## Decisions locked (see ADRs)

| ADR | Decision |
|-----|----------|
| DS ADR-010…012 | React/TS/Tailwind/Radix pattern; brand QinComic; logo Panel Q |
| [ADR-020](../../architecture/ADR-020-nextjs-app-router.md) | Next.js App Router + TypeScript strict |
| [ADR-021](../../architecture/ADR-021-state-management.md) | TanStack Query + Zustand + URL + IDB |
| [ADR-022](../../architecture/ADR-022-editor-tiptap.md) | TipTap qua adapter; JSON + sanitized HTML |
| [ADR-023](../../architecture/ADR-023-async-jobs-polling.md) | Job model + polling P1; SSE optional P2 |
| [ADR-024](../../architecture/ADR-024-pwa-workbox.md) | Serwist/Workbox; cache matrix; iOS install UX |
| [ADR-025](../../architecture/ADR-025-strangler-migration.md) | Strangler; `/tools/change-version` legacy |
| [ADR-026](../../architecture/ADR-026-feature-structure.md) | Feature modules + FSD-lite boundaries |

---

## 1. Overall architecture

### 1.1 Render strategy

| Surface | Routes (examples) | Render | Cache / update |
|---------|-------------------|--------|----------------|
| Public SEO | `/truyen/[slug]`, `/truyen/[slug]/chuong-[n]`, `/the-loai/[slug]`, `/tac-gia/[slug]` | SSR + ISR | Revalidate 60–300s (story), 30–60s (chapter); `revalidateTag('story:{id}')` / `chapter:{id}` on publish/edit |
| Auth | `/dang-nhap`, `/dang-ky` | SSR light | Short cache or no-store |
| Author studio | `/studio/*` | CSR (client components, `noindex`) | TanStack Query only |
| Admin | `/admin/*` | CSR, capability gate, `noindex` | Same |
| Legacy tools | `/tools/change-version/*` | Express static / existing UI | Unchanged until wrapper exists |
| Offline | `/offline` | Static shell | Precached |

**Server load:** CDN/ISR absorbs public traffic; studio/admin hydrate on client. Origin CPU mainly cold ISR + authenticated APIs.

**Author vs reader freshness:** Studio invalidates Query immediately. Public readers get new content after tag revalidation (acceptable tens of seconds) or soft navigation refresh.

### 1.2 Repository layout

```text
apps/web/                          # Next.js app
  app/
    (public)/ …
    (studio)/studio/ …
    (admin)/admin/ …
    (auth)/ …
    offline/page.tsx
    manifest.ts / manifest.webmanifest
  src/
    shared/                        # ui primitives, api-client, config, i18n, analytics
    entities/                      # story, chapter, user (models + mappers)
    features/                      # auth-guard, shelf, vote, install-pwa, …
    widgets/                       # ReaderShell, ChapterEditor, …
    modules/                       # accounts, stories, chapters, reader, discover,
                                   # community, author-studio, downloads, admin
                                   # each exposes public.ts only
  public/icons/
packages/
  eslint-config-boundaries/
design-system/                     # existing tokens (consumed, not duplicated)
server/ or repo root               # existing Express (server.js) — strangler host
docs/architecture/ADR-*.md
qa/
```

**Dependency direction (lint-enforced):**

`app → modules | widgets | features → entities → shared`  
Modules must not import sibling modules; only via each module’s `public.ts`.

### 1.3 Layering inside a module

| Layer | May know | Must not |
|-------|----------|----------|
| `ui/` | Props, tokens, `data-testid` | API, stores, router |
| `hooks/` / containers | Query, Zustand, `useCan`, router | Raw `fetch`, unsanitized HTML inject |
| `api/` | `apiClient`, DTO → model | React components |
| `model/` | Types, Zod, pure domain | I/O |

### 1.4 Nested layouts

- `PublicShell` — bottom nav when standalone (Khám phá / Tủ / Đọc tiếp / Tôi)
- `ReaderLayout` — minimal chrome, reader themes, hide chrome on scroll
- `AuthorStudioLayout` — dense sidebar, autosave indicator
- `AdminLayout` — compact density (DS ADR-006)
- `AuthLayout` — centered forms

Density and tokens follow `design-system` (`data-theme`, `data-reader-theme`).

### 1.5 Strangler migration (rollback-friendly)

1. Express serves everything (today). Rollback = do not deploy `apps/web`.
2. **Confirmed with BE ADR-035:** Nest API is public front; proxies `/tools/*` (and legacy tool APIs) to Express; Next talks to `/api/v1` on same parent domain.
3. Cookie session shared (`Path=/`). Dual-accept legacy admin cookie during transition if needed.
4. Cut public SEO routes to Next gradually behind flag `FF_NEXT_PUBLIC_ROUTES`.
5. Wrap downloads in React that calls `/api/v1/jobs`; retire old HTML when parity proven.

Feature flag `LEGACY_TOOLS=1` keeps Express UI reachable.

---

## 2. Architectural patterns

### 2.1 State placement

| Kind | Store | Examples |
|------|-------|----------|
| Server | TanStack Query v5 | Story, chapter, shelf, jobs |
| Client global UI | Zustand | Toasts queue, install prompt deferred, chrome visibility |
| URL | `searchParams` | Filters, page, sort |
| Form | React Hook Form + Zod | Login, story meta, publish |
| Durable client | `localStorage` / IndexedDB | Reader settings, drafts, offline chapters, sync outbox |

Rule: if it comes from API and can be stale → Query. If it must survive refresh and is user preference → durable. If it shares the page with others via link → URL.

### 2.2 API client

- Single `apiClient` (fetch wrapper) with base URL from env.
- Request/response validated with Zod; types derived from schemas (OpenAPI later optional).
- Normalized error: `{ code, messageVi, fields?, status }`.
- 401 → session probe then logout + draft preserve; 403 → forbidden UI; 429 → backoff; timeout + AbortController; limited retry on idempotent GET.
- Query keys: `['stories', id]`, `['chapters', storyId, n]`, … Invalidate by domain prefix on mutation settle.
- Authenticated responses: **not** cached in SW (see ADR-024).

### 2.3 Optimistic updates

Apply to: vote, follow, add-to-shelf. Pattern: `onMutate` snapshot → patch cache → `onError` restore → `onSettled` invalidate.

### 2.4 Auth & authorization (client)

- Session cookie HttpOnly (no access token in `localStorage`).
- Next middleware for coarse route protection; client `AuthGate` for UX.
- `useCan(action, resource)` reads capabilities from `/api/v1/me` (backend source of truth).
- Code-split: reader bundle must not load admin/studio charts/editor until needed.
- On mid-session expiry: freeze editor, persist draft to IDB, prompt re-login, restore.

### 2.5 Routing

- Friendly URLs: `/truyen/{slug}`, `/truyen/{slug}/chuong-{n}`.
- Auth/login as intercepting/modal route where useful.
- Scroll restoration for list → detail → back.
- PWA `start_url: /?source=pwa`; deep links keep path for installed app.

### 2.6 Editor

- TipTap (ProseMirror) behind `EditorPort` adapter.
- Persist: ProseMirror JSON primary; render with server-sanitized HTML (DOMPurify policy mirrored server-side).
- Autosave: debounce 2–3s, outbound queue, retry, status `saving | saved | error`.
- Local draft in IndexedDB; `beforeunload` + in-app navigation block when dirty.
- Conflict: `version` / ETag; on 409 show diff/choice UI (keep local vs server).
- Mobile: pad bottom using `visualViewport` so keyboard does not cover caret.

### 2.7 Reader

- Split long chapter into blocks for paint performance.
- Prefetch next chapter when near end.
- Progress: write local first, enqueue sync.
- Apply reader settings (font size, family, line-height, light/dark/sepia) **before first paint** (inline boot script or blocking read of stored prefs) to avoid flash.

### 2.8 Async jobs (download / convert)

- `POST /api/v1/jobs` → `{ jobId }`; client polls `GET /api/v1/jobs/:id`.
- Persist `jobId` in IDB so reload resumes.
- Notify on `done` / `failed` (in-app toast; push later).
- Legacy Express endpoints remain under `/tools` / existing `/api/*` until aliased.

### 2.9 Forms & errors & i18n & flags

- Shared Zod schemas; map server field errors; submit lock; keep values on error.
- Error boundaries per route and heavy features; catalog `ERROR_CATALOG_VI`; abstract logger.
- i18n: `vi` default; structure ready for `en`.
- Feature flags: `NEXT_PUBLIC_FF_MONETIZATION`, `FF_COMMENT_INLINE`, `FF_NEXT_PUBLIC_ROUTES`, etc.

### 2.10 Config, observability, security

- Secrets never in `NEXT_PUBLIC_*`.
- Analytics behind `track(eventName, props)` with a fixed event catalog.
- Web Vitals reported to same sink.
- CSP; sanitize user HTML; client+server file validation; Dependabot/`npm audit` in CI.

---

## 3. PWA & mobile

### 3.1 Installability

- Full Web App Manifest: `id`, `name`, `short_name`, `start_url`, `scope`, `display: standalone`, theme/background, 192/512 + maskable icons, shortcuts (Tủ truyện, Đọc tiếp, Soạn chương).
- HTTPS required in production.
- **Android/Chrome:** capture `beforeinstallprompt`; show custom CTA only after meaningful engagement (e.g. finished one chapter); remember dismiss; hide when already standalone.
- **iOS:** no `beforeinstallprompt` (verified 2025–26 docs). Custom Vietnamese guide: Chia sẻ → Thêm vào MH chính. Keep `apple-touch-icon` (180), `apple-mobile-web-app-capable`, title; `viewport-fit=cover` + `env(safe-area-inset-*)`. Detect standalone via `navigator.standalone` or `(display-mode: standalone)`. iOS 16.4+ allows Add to Home Screen from other WebKit browsers too.

### 3.2 Service worker cache matrix

| Resource | Strategy |
|----------|----------|
| App shell, JS, CSS, fonts | Precache, versioned cache-first |
| Covers, public lists | Stale-while-revalidate; max entries + TTL |
| Chapter body | Network-first; cache fallback for re-read |
| Authenticated / personal API | Network-only; purge `private:*` on logout |
| Offline fallback | `/offline` |
| Updates | Prompt “Có bản mới”; **do not** force reload if editor dirty |

### 3.3 Offline

- RD-08: user-selected chapter download → IndexedDB + quota management.
- Light mutations (progress, shelf): outbox; Background Sync when available, else `online` + app resume.
- Author drafts never lost offline; publish only online with clear messaging.
- Global offline banner.

### 3.4 Standalone UX

- In-app back + Android system back (`popstate`).
- `dvh`, virtual keyboard handling, `overscroll-behavior` on reader, ≥44px targets, no hover-only affordances, text selectable in reader.
- Dynamic `theme-color` per reader theme.
- Skeletons; external links; Web Share API.
- File download in standalone: prefer server `Content-Disposition`; Web Share for files when needed (esp. iOS).
- Push (SOC-05, later): request permission in context, never on first open; Home Screen–only on iOS.

### 3.5 Performance budgets (mid-range + 4G)

| Metric / budget | Target |
|-----------------|--------|
| LCP (story + reader) | ≤ 2.5s |
| INP | ≤ 200ms |
| CLS | ≤ 0.1 |
| Initial JS (public route, gzip) | ≤ 170 KB |
| Critical CSS | ≤ 40 KB |
| Fonts | Vietnamese subsets; `font-display: swap` |

Route-based code splitting; lazy TipTap and admin charts; `srcset` + WebP/AVIF; fixed cover aspect ratio; virtualize long lists when needed.

---

## 4. Quality bar

- TypeScript `strict`; ESLint + Prettier; path aliases; Conventional Commits.
- Vitest + Testing Library; MSW contract tests; Playwright E2E: login, read chapter, compose+publish, PWA install path, offline.
- `data-testid` = `{domain}-{element}` per design-system principles.
- Lighthouse CI thresholds; manual Android Chrome + iOS Home Screen checks; slow-3G / offline simulation.
- a11y: focus on route change, live regions for toasts, full keyboard paths.
- Every major decision has an ADR (this set ADR-020…026; DS ADR-001…012 for visual/brand).

## 5. Implementation sequence (after plan approval)

| Step | Deliverable | Rollback |
|------|-------------|----------|
| (a) | Next scaffold, lint, test, CI, boundaries | Delete/disable `apps/web` deploy |
| (b) | apiClient, auth, `useCan`, routing, layouts | Flags off new routes |
| (c) | PWA shell: manifest, SW, update UX, offline, iOS guide | Disable SW registration |
| (d) | Reader page patterns | Feature flag |
| (e) | Editor + autosave | Feature flag |
| (f) | Async job wrapper for change-ver | Keep `/tools` Express UI |
| (g) | Offline read + sync outbox | Flag off |
| (h) | Perf measurement & optimize | N/A |

After each step: run tests + Lighthouse; report numbers; list decisions needing product sign-off.

## 6. Open questions (non-blocking for scaffold)

1. Install sheet screenshots / store-like promo images for Android install dialog.
2. Exact capability matrix document path (accounts module) when BA delivers it.
3. Proxy topology trên Render: Next reverse-proxy Express vs Express reverse-proxy Next — **default: Express giữ port public, proxy `/` mới sang Next khi flag bật; `/tools` luôn Express** (chi tiết trong plan).

## 7. Success criteria for foundation

- [ ] `apps/web` builds and runs locally with TS strict and boundary lint.
- [ ] Public story/chapter route templates SSR with sample data or MSW.
- [ ] PWA installable on Android Chrome; iOS shows custom install guide; standalone hides browser chrome affordances correctly.
- [ ] Legacy `/tools/change-version` still works on same origin.
- [ ] ADR set committed under `docs/architecture/`.
- [ ] Lighthouse PWA + performance budgets measured on a reference page (numbers recorded even if not yet green).

