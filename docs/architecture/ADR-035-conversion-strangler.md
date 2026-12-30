# ADR-035 — Conversion strangler + Nest front proxy

**Date:** 2026-09-24  
**Status:** Accepted  
**Tags:** migration, conversion  
**Aligns with:** FE ADR-025, ADR-023

## Context

Module tải/đổi ver Express phải sống sót; FE mới cần job 202 + polling.

## Options

1. Nest front; proxy `/tools` → Express; Conversion facade + BullMQ  
2. Express front; proxy `/api/v1` → Nest  
3. Rewrite conversion vào Nest trước launch  

## Decision

**Nest is public front.** Proxy `/tools/*` (and legacy tool APIs) to Express. New `POST /api/v1/jobs` enqueues work; workers call legacy bridge. Each step feature-flagged; rollback = stop proxy cutover / run Express standalone.

## Consequences

- API-first rõ ràng cho FE.  
- Hai process trong prod đến khi bridge đủ.  
- Cookie domain và CSRF phải cover cả hai origin paths.  
