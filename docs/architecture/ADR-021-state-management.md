# ADR-021 — State management split

**Date:** 2026-09-24  
**Status:** Accepted  
**Tags:** state, cache

## Context

Ứng dụng có dữ liệu server (truyện, chương), UI ephemeral, filter chia sẻ qua URL, form dài, và preference đọc cần bền trên thiết bị yếu/mạng 4G.

## Options

1. TanStack Query + Zustand (+ URL + IDB)  
2. SWR + Redux Toolkit  
3. Chỉ React context / server components state  

## Decision

- **Server state:** TanStack Query v5  
- **Client UI global:** Zustand  
- **Shareable UI state:** URL search params  
- **Forms:** React Hook Form + Zod  
- **Durable:** localStorage (reader settings) + IndexedDB (drafts, offline chapters, outbox)  

## Consequences

- Quy tắc rõ “cái gì nằm đâu” giảm cache bugs.  
- Optimistic updates dùng API chuẩn của Query.  
- Không nhồi server data vào Redux.  
