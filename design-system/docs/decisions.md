# Quyết định đã chốt & câu hỏi mở

## Đã chốt (ADR)

| ID | Quyết định | Ngày |
|---|---|---|
| ADR-001 | Hướng thị giác **C — Midnight Teal** | 2026-09-24 |
| ADR-002 | Token 3 tầng: primitive → semantic → component | 2026-09-24 |
| ADR-003 | Theme UI (`data-theme`) độc lập theme đọc (`data-reader-theme`) gồm light/dark/sepia | 2026-09-24 |
| ADR-004 | Font: Be Vietnam Pro (UI), Sora (display), Literata (đọc), Crimson Pro (đọc alt) | 2026-09-24 |
| ADR-005 | Spacing base **4px**; touch min **44px** | 2026-09-24 |
| ADR-006 | Density: comfortable (Reader/Author) / compact (Admin) | 2026-09-24 |
| ADR-007 | Light brand button = sky-700 để chữ trắng đạt AA | 2026-09-24 |
| ADR-008 | Chart palette Okabe–Ito inspired | 2026-09-24 |
| ADR-009 | UI theme mặc định = **dark** (khớp Style C) | 2026-09-24 |
| ADR-010 | Stack: React + TypeScript + Tailwind + Radix/shadcn pattern + Storybook | 2026-09-24 |
| ADR-011 | Tên thương hiệu **QinComic** | 2026-09-24 |
| ADR-012 | Logo chính thức = **QinComic Logo Kit** (`brand/svg/`); component `<Logo />` consume kit | 2026-09-24 |
| ADR-020…026 | Kiến trúc FE nền tảng (Next.js, state, TipTap, jobs, PWA, strangler, FSD-lite) — xem `docs/architecture/` và spec `docs/superpowers/specs/2026-09-24-frontend-architecture-pwa-design.md` | 2026-09-24 |

## Giả định còn lại

| ID | Giả định |
|---|---|
| ASSUME-02 | Icon: Lucide |
| ASSUME-04 | i18n keys từ đầu; ship tiếng Việt trước |
| ASSUME-05 | App vanilla hiện tại map dần sang token; nền tảng mới consume DS |

## Câu hỏi mở

1. Figma: tạo file mới từ token + logo kit, hay bạn có file sẵn?
2. Tiếp **(d) Editor / Data** hay **(e) Patterns**?
3. Đồng bộ accent UI với palette cáo cam của logo kit, hay giữ Midnight Teal riêng?

## Changelog

### 0.3.1 — 2026-09-24
- Apply QinComic Logo Kit toàn hệ thống: `assets/brand/`, `apps/web/public/brand/`, favicon, header `index.html` / `admin.html`, AppShell Next.js, webmanifest

### 0.3.0 — 2026-09-24
- 10 đề xuất logo trong `brand/proposals/`
- (c) Story/Reader components (StoryCard, ReaderView, Settings, …)

### 0.2.0 — 2026-09-24
- Brand QinComic + logo SVG + `<Logo />`
- Component lõi: Button, Input, Link, Card, Modal, Toast, Tabs
- Storybook scaffold (`npm run storybook` trong `design-system/`)

### 0.1.0 — 2026-09-24
- Tokens + themes + contrast audit
