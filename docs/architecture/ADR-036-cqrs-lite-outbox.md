# ADR-036 — CQRS lite + transactional outbox

**Date:** 2026-09-24  
**Status:** Accepted  
**Tags:** data, events, performance

## Context

Đọc >> ghi; cần HTML sạch cho SSR, counters, reindex, notify mà không làm chậm publish.

## Options

1. CQRS lite + outbox  
2. Fully synchronized writes in one request  
3. Full CQRS with separate read DB  

## Decision

Keep same PostgreSQL; maintain read-optimized columns/projections; **transactional outbox** for async side effects. Counter flush async (SLA in backend spec).

## Consequences

- Publish path nhanh, eventual consistency có chủ đích.  
- Cần monitor outbox lag.  
- Chưa cần read replica đến khi mức L.  
