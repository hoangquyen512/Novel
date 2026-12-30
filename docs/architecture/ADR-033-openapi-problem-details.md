# ADR-033 — OpenAPI contract-first + Problem Details

**Date:** 2026-09-24  
**Status:** Accepted  
**Tags:** api, contract

## Context

FE cần mock song song, lỗi máy-đọc được, mã ổn định cho i18n.

## Options

1. OpenAPI 3.1 first + RFC 9457 Problem Details  
2. Code-first generate docs later  
3. GraphQL  

## Decision

Publish **OpenAPI** in `docs/api/openapi-v1.yaml` / `packages/api-contract` before feature code. Errors use **RFC 9457** with stable `code`. REST `/api/v1`.

## Consequences

- FE MSW từ contract.  
- CI contract tests bắt drift.  
- GraphQL không dùng P1 (tránh dual surface).  
