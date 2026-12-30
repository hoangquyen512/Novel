# Accounts & RBAC Implementation Plan

> **For agentic workers:** Implement Identity (ACC-01…04) per ADR-020/026/030–033 and OpenAPI `/api/v1`.

**Goal:** Ship Tài khoản & Phân quyền with real DB, NestJS API, Next.js UI, Playwright regression + screenshots.

**Architecture:** Modular NestJS Identity in `apps/api`; Next.js App Router in `apps/web`; Prisma SQLite locally (Postgres-ready schema); session cookie + CSRF; permission codes (not role hard-code).

**Tech Stack:** NestJS 10, Prisma, argon2, express-session, Next.js 15, design-system tokens, Playwright.

## Global Constraints

- API prefix `/api/v1`; RFC 9457 Problem Details; permission matrix as SoT.
- Session HttpOnly cookie; no JWT in localStorage.
- Vietnamese user-facing errors; no email enumeration on forgot-password.
- Screens load data only from API/DB (no hardcoded user lists).
