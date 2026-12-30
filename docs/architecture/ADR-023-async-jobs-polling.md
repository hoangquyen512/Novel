# ADR-023 — Async jobs via polling (P1)

**Date:** 2026-09-24  
**Status:** Accepted  
**Tags:** jobs, downloads, realtime

## Context

Module tải/đổi ver chạy lâu; cần theo dõi tiến trình, sống sót qua reload, hoạt động sau PWA background constraints. Express hiện tại chưa có WebSocket infrastructure.

## Options

1. Polling `GET /jobs/:id`  
2. SSE  
3. WebSocket  

## Decision

**P1: job model + polling** (interval backoff). Persist `jobId` in IndexedDB. **P2 optional:** SSE for lower latency. WebSocket không chọn cho P1.

## Consequences

- Dễ gắn lên Express hiện có; dễ debug; thân thiện firewall.  
- Nhiều job đồng thời tạo thêm request — chấp nhận với backoff và `ETag`/`If-None-Match`.  
- UI phải chịu latency vài trăm ms–vài giây giữa các tick.  
