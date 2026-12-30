# ADR-025 — Strangler migration with legacy tools

**Date:** 2026-09-24  
**Status:** Accepted  
**Tags:** migration, downloads, auth

## Context

Module tải/đổi ver (`server.js`, `index.html`, CHANGE-VER) phải tiếp tục chạy. Không big-bang rewrite.

## Options

1. Strangler cùng domain + path `/tools/change-version`  
2. Subdomain tách biệt ngay  
3. Rewrite toàn bộ tools vào React trước launch  

## Decision

**Strangler cùng domain:** Nest API is the public front (BE ADR-035); proxies `/tools/*` to Express. Next owns UI routes; Conversion facade exposes `/api/v1/jobs`. Shared session cookie on parent domain. Feature flags per cutover. Each step reversible.

## Consequences

- Zero downtime for tools users.  
- Tạm thời hai UI stack — chấp nhận đến khi wrapper React gọi cùng API.  
- Cần quy ước CORS/cookie và proxy cẩn thận trên Render/production.  
