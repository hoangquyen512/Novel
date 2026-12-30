# ADR-032 — Session cookie authentication

**Date:** 2026-09-24  
**Status:** Accepted  
**Tags:** security, auth  
**Aligns with:** FE assumption A-02, ADR-020

## Context

FE PWA cần thu hồi phiên dễ, tránh token trong localStorage (XSS).

## Options

1. HttpOnly session cookie + CSRF + Redis store  
2. JWT access + refresh rotation  
3. Hybrid BFF-only cookies  

## Decision

**Session cookie** `HttpOnly; Secure; SameSite=Lax` (Strict nếu cùng site thuần), CSRF cho mutating, sessions in Redis, argon2id passwords, lockout, revoke-all. OAuth attaches to same session.

## Consequences

- Khớp `useCan` + 401/403 semantics.  
- Cần shared parent domain giữa Next và API.  
- Mobile WebView/Safari cookie rules phải test trên thiết bị thật.  
