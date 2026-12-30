# ADR-020 — Next.js App Router + TypeScript

**Date:** 2026-09-24  
**Status:** Accepted  
**Tags:** framework, seo, pwa  
**Extends:** design-system ADR-010 (React + TypeScript + Tailwind + Radix/shadcn pattern)

## Context

Cần frontend SEO cho trang truyện/chương, CSR cho studio/admin, PWA trên mobile VN, và strangler với Express hiện có (Node). Design-system đã chốt React/TS/Tailwind; cần chọn meta-framework.

## Options

1. Next.js App Router + TS  
2. Vite React SPA + Express API  
3. Nuxt 3  

## Decision

Chọn **Next.js App Router + TypeScript strict** trong monorepo `apps/web` (package id `qincomic-web`). Brand hiển thị: **QinComic**.

Styling: Tailwind map **chỉ** sang semantic tokens từ `design-system/`; component theo Radix/shadcn pattern nhưng skin Midnight Teal (không dùng palette mặc định shadcn).

## Consequences

- SSR/ISR và on-demand `revalidateTag` cho nội dung công khai.  
- Route groups tách public / studio / admin.  
- Learning curve App Router; kiểm soát bundle chặt (budget 170 KB JS).  
- Cùng hệ Node với Express → proxy `/tools` dễ.  
