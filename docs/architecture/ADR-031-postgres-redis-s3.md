# ADR-031 — PostgreSQL + Redis + object storage

**Date:** 2026-09-24  
**Status:** Accepted  
**Tags:** data, infrastructure

## Context

Cần DB quan hệ cho truyện/chương/quyền, cache/session/queue cho mobile/PWA, lưu ảnh và file xuất.

## Options

1. PostgreSQL + Redis + S3-compatible  
2. MySQL + Redis + local disk  
3. MongoDB primary  

## Decision

**PostgreSQL 16** (JSON, FTS, ULID-friendly), **Redis** (sessions, cache, BullMQ), **S3-compatible** (R2/S3) + CDN. Scale target **M**.

## Consequences

- Compose local đủ để dev.  
- Không lưu blob trên disk API (stateless).  
- Chi phí object storage/CDN theo dõi từ sớm.  
